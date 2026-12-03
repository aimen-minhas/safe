import {
  cleanSupabaseUrl,
  isSupabaseConfigured,
  supabase,
  supabaseAnonKey,
} from './supabaseClient';
import type { ChatMessage, PageContextKey } from '../types/safety';

export interface GeminiChatRequest {
  prompt: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  pageContext: PageContextKey;
  imageBase64?: string;
  mimeType?: string;
}

export interface GeminiChatResponse {
  reply: string;
  modelUsed?: string;
}

async function extractFullInvokeError(error: unknown): Promise<string> {
  if (!error || typeof error !== 'object') {
    return String(error || 'Unknown Supabase Edge Function error');
  }

  const errObj = error as { message?: string; name?: string; status?: number; context?: Response };
  const parts: string[] = [];

  if (errObj.message) {
    parts.push(errObj.message);
  }

  const ctx = errObj.context;
  if (ctx && typeof ctx.clone === 'function') {
    try {
      const cloned = ctx.clone();
      const raw = await cloned.text();
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as { error?: string; message?: string; msg?: string };
          const bodyMsg = parsed.error || parsed.message || parsed.msg || raw;
          if (bodyMsg && !parts.includes(bodyMsg)) {
            parts.push(`Details (HTTP ${ctx.status}): ${bodyMsg}`);
          }
        } catch {
          parts.push(`Details (HTTP ${ctx.status}): ${raw}`);
        }
      } else if (ctx.status) {
        parts.push(`HTTP ${ctx.status} ${ctx.statusText || ''}`.trim());
      }
    } catch {
      // Ignore response read failure
    }
  } else if (ctx && typeof ctx.text === 'function') {
    try {
      const raw = await ctx.text();
      if (raw) parts.push(raw);
    } catch {
      // Ignore
    }
  }

  return parts.join(' — ') || 'Supabase Edge Function request failed.';
}

async function callLocalServerProxy(payload: GeminiChatRequest): Promise<GeminiChatResponse | null> {
  try {
    const res = await fetch('/functions/v1/gemini-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const rawText = await res.text();
    const parsed = JSON.parse(rawText) as { reply?: string; modelUsed?: string };
    if (res.ok && parsed.reply) {
      return {
        reply: parsed.reply,
        modelUsed: parsed.modelUsed,
      };
    }
  } catch {
    // Ignore local proxy failure so caller reports original Edge Function error
  }
  return null;
}

export async function invokeGeminiChat(payload: GeminiChatRequest): Promise<GeminiChatResponse> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke<GeminiChatResponse>('gemini-chat', {
      body: payload,
    });
    if (error) {
      const fullError = await extractFullInvokeError(error);
      const localFallback = await callLocalServerProxy(payload);
      if (localFallback) {
        return localFallback;
      }
      if (/gemini-2\.5-flash|no longer available/i.test(fullError)) {
        throw new Error(
          `${fullError} — Please redeploy supabase/functions/gemini-chat/index.ts to your Supabase Edge Function.`
        );
      }
      throw new Error(fullError);
    }
    if (!data?.reply) {
      throw new Error(
        `No reply received from gemini-chat at ${cleanSupabaseUrl}/functions/v1/gemini-chat`
      );
    }
    return data;
  }

  const endpoint = cleanSupabaseUrl
    ? `${cleanSupabaseUrl}/functions/v1/gemini-chat`
    : '/functions/v1/gemini-chat';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (supabaseAnonKey) {
    headers.Authorization = `Bearer ${supabaseAnonKey}`;
    headers.apikey = supabaseAnonKey;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  let parsed: { reply?: string; modelUsed?: string; error?: string; message?: string } = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // Non-JSON response
  }

  if (!res.ok || !parsed.reply) {
    if (cleanSupabaseUrl) {
      const localFallback = await callLocalServerProxy(payload);
      if (localFallback) {
        return localFallback;
      }
    }
    const detail = parsed.error || parsed.message || rawText || res.statusText || 'Unknown error';
    throw new Error(`Edge Function error (HTTP ${res.status}) at ${endpoint}: ${detail}`);
  }

  return {
    reply: parsed.reply,
    modelUsed: parsed.modelUsed,
  };
}

export function historyToRequest(messages: ChatMessage[]): Array<{ role: 'user' | 'model'; text: string }> {
  return messages.slice(-10).map((m) => ({
    role: m.role,
    text: m.text,
  }));
}

export async function compressImageToBase64(
  file: File,
  maxWidth = 1024,
  quality = 0.7
): Promise<{ base64: string; previewDataUrl: string; mimeType: 'image/jpeg' }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const previewDataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = previewDataUrl.replace(/^data:image\/jpeg;base64,/, '');
        resolve({
          base64,
          previewDataUrl,
          mimeType: 'image/jpeg',
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
