import { isSupabaseConfigured, supabase } from './supabaseClient';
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

export async function invokeGeminiChat(payload: GeminiChatRequest): Promise<GeminiChatResponse> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke<GeminiChatResponse>('gemini-chat', {
      body: payload,
    });
    if (error) {
      throw new Error(error.message || 'Supabase Edge Function failed.');
    }
    if (!data?.reply) {
      throw new Error('No reply received from SafeRoute AI.');
    }
    return data;
  }

  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
  const endpoint = supabaseUrl
    ? `${supabaseUrl.replace(/\/$/, '')}/functions/v1/gemini-chat`
    : '/functions/v1/gemini-chat';

  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (anonKey) {
    headers.Authorization = `Bearer ${anonKey}`;
    headers.apikey = anonKey;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    reply?: string;
    modelUsed?: string;
    error?: string;
  };

  if (!res.ok || !data.reply) {
    throw new Error(data.error || `SafeRoute AI request failed (${res.status})`);
  }

  return {
    reply: data.reply,
    modelUsed: data.modelUsed,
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
