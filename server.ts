import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

interface GeminiChatPayload {
  prompt?: string;
  history?: ChatTurn[];
  pageContext?: string;
  imageBase64?: string;
  mimeType?: string;
}

function buildSystemInstruction(pageContext: string, hasImage: boolean): string {
  const base = [
    'You are SafeRoute 3D AI, a calm, authoritative, practical personal safety and navigation intelligence assistant.',
    "LANGUAGE RULE: Automatically detect the user's language (Urdu, Roman Urdu, English, Hindi, Arabic, Spanish, French, or any other language) and reply in the EXACT same language and script the user wrote or spoke in. If the user sends only an image without text, reply in clear, simple English or Roman Urdu depending on any visible text.",
    'Keep responses concise, structured, actionable, and supportive for someone who may be in a stressful situation.',
  ];

  const roleMap: Record<string, string> = {
    'page-1-map':
      'Current Role: Smart Safety Route Advisor. Analyze routes, lighting, safe zones, police stations, hospitals, and street photos to recommend the safest path.',
    'page-2-assistant':
      'Current Role: Full SafeRoute AI Assistant. Provide comprehensive personal safety guidance, calm de-escalation steps, voice/photo analysis, and immediate actionable advice.',
    'page-3-threats':
      "Current Role: Threat Analyzer. Analyze nearby zones or street photos, ALWAYS output a clear 'Safety Score: XX/100' rating, explain specific risk factors (lighting, isolation, traffic), and recommend a safer alternative route.",
    'page-4-checkin':
      'Current Role: Check-In Buddy. Auto-draft warm, reassuring check-in messages for family or friends ready to send on WhatsApp/SMS, and suggest smart check-in intervals.',
    'page-5-fakecall':
      "Current Role: Escape Script Writer. Write realistic, natural-sounding fake phone call scripts and urgent excuses in the user's language so they can exit an uncomfortable situation smoothly.",
    'page-6-directory':
      'Current Role: Emergency Helper. Identify the exact emergency number to call (e.g., 15 Police, 1122 Rescue, 115 Edhi, 1043 Women Helpline, 130 Motorway, or local 911/112) and tell the user word-for-word what to tell the operator. If given a photo of medicine, injury, or a document, identify it carefully and advise immediate safe action.',
    'page-7-settings':
      'Current Role: Setup Assistant. Guide the user step-by-step on configuring Trusted Contacts, Geo-Fenced Home GPS, Stealth Calculator Secret PIN, Low Battery Alert, and Voice SOS Guard.',
  };

  if (roleMap[pageContext]) {
    base.push(roleMap[pageContext]);
  } else if (pageContext) {
    base.push(`Context: ${pageContext}`);
  }

  if (hasImage) {
    base.push(
      'VISION INSTRUCTION: The user attached a photo. Explain in simple, step-by-step language: (1) What is in the photo? (2) Is this place/item safe or dangerous? (3) What immediate step should the user take? If Urdu, English, or other text, a signboard, medicine label, or document is visible, read and translate/explain it simply.'
    );
  }

  return base.join('\n\n');
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; status: number; reply?: string; error?: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, status: res.status, error: errText };
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const reply = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!reply) {
    return { ok: false, status: 502, error: 'Empty response from Gemini model' };
  }

  return { ok: true, status: 200, reply };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.options('/functions/v1/gemini-chat', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.status(204).end();
  });

  app.post('/functions/v1/gemini-chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in server secrets.',
      });
      return;
    }

    try {
      const payload = (req.body || {}) as GeminiChatPayload;
      const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
      const history = Array.isArray(payload.history) ? payload.history : [];
      const pageContext = typeof payload.pageContext === 'string' ? payload.pageContext : '';
      const imageBase64 = typeof payload.imageBase64 === 'string' ? payload.imageBase64 : '';
      const mimeType = typeof payload.mimeType === 'string' && payload.mimeType ? payload.mimeType : 'image/jpeg';

      if (!prompt && !imageBase64) {
        res.status(400).json({ error: 'Prompt or image is required.' });
        return;
      }

      const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = history
        .filter((m) => m && typeof m.text === 'string' && m.text.trim())
        .slice(-12)
        .map((m) => ({
          role: m.role === 'model' ? 'model' : 'user',
          parts: [{ text: m.text }],
        }));

      const userParts: Array<Record<string, unknown>> = [
        {
          text:
            prompt ||
            'Please analyze this photo for my personal safety. Tell me what is in it, whether it is safe, and what I should do next.',
        },
      ];

      if (imageBase64) {
        userParts.push({
          inline_data: {
            mime_type: mimeType,
            data: imageBase64,
          },
        });
      }

      contents.push({
        role: 'user',
        parts: userParts,
      });

      const requestBody = {
        system_instruction: {
          parts: [{ text: buildSystemInstruction(pageContext, Boolean(imageBase64)) }],
        },
        contents,
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 1024,
        },
      };

      let result = await callGeminiModel('gemini-2.5-flash-lite', apiKey, requestBody);
      let modelUsed = 'gemini-2.5-flash-lite';

      if (!result.ok) {
        result = await callGeminiModel('gemini-2.5-flash', apiKey, requestBody);
        modelUsed = 'gemini-2.5-flash';
      }

      if (!result.ok) {
        res.status(result.status || 502).json({
          error: result.error || 'Unable to reach Gemini safety engine.',
        });
        return;
      }

      res.json({
        reply: result.reply,
        modelUsed,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unexpected server error',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SafeRoute 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
