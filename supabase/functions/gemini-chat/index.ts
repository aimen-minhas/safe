// Supabase Edge Function: supabase/functions/gemini-chat/index.ts
// Deploy with: supabase functions deploy gemini-chat
// Set secret: supabase secrets set GEMINI_API_KEY=your_key

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ChatTurn {
  role: "user" | "model";
  text: string;
}

interface RequestPayload {
  prompt?: string;
  history?: ChatTurn[];
  pageContext?: string;
  imageBase64?: string;
  mimeType?: string;
}

function buildSystemInstruction(pageContext: string, hasImage: boolean): string {
  const base = [
    "You are SafeRoute 3D AI, a calm, authoritative, practical personal safety and navigation intelligence assistant.",
    "LANGUAGE RULE: Automatically detect the user's language (Urdu, Roman Urdu, English, Hindi, Arabic, Spanish, French, or any other language) and reply in the EXACT same language and script the user wrote or spoke in. If the user sends only an image without text or asks in Roman Urdu, default to clear, empathetic Roman Urdu + simple English terms unless another language is specified.",
    "Keep responses concise, structured, actionable, and supportive for someone who may be in a stressful situation.",
  ];

  const roleMap: Record<string, string> = {
    "page-1-map":
      "Current Role: Smart Safety Route Advisor. Analyze routes, lighting, safe zones, police stations, hospitals, and street photos to recommend the safest path.",
    "page-2-assistant":
      "Current Role: Full SafeRoute AI Assistant. Provide comprehensive personal safety guidance, calm de-escalation steps, voice/photo analysis, and immediate actionable advice.",
    "page-3-threats":
      "Current Role: Threat Analyzer. Analyze nearby zones or street photos, ALWAYS output a clear 'Safety Score: XX/100' rating, explain specific risk factors (lighting, isolation, traffic), and recommend a safer alternative route.",
    "page-4-checkin":
      "Current Role: Check-In Buddy. Auto-draft warm, reassuring check-in messages for family or friends ready to send on WhatsApp/SMS, and suggest smart check-in intervals.",
    "page-5-fakecall":
      "Current Role: Escape Script Writer. Write realistic, natural-sounding fake phone call scripts and urgent excuses in the user's language so they can exit an uncomfortable situation smoothly.",
    "page-6-directory":
      "Current Role: Emergency Helper. Identify the exact emergency number to call (e.g., 15 Police, 1122 Rescue, 115 Edhi, 1043 Women Helpline, 130 Motorway, or local 911/112) and tell the user word-for-word what to tell the operator. If given a photo of medicine, injury, or a document, identify it carefully and advise immediate safe action.",
    "page-7-settings":
      "Current Role: Setup Assistant. Guide the user step-by-step on configuring Trusted Contacts, Geo-Fenced Home GPS, Stealth Calculator Secret PIN, Low Battery Alert, and Voice SOS Guard.",
  };

  if (roleMap[pageContext]) {
    base.push(roleMap[pageContext]);
  } else if (pageContext) {
    base.push(`Context: ${pageContext}`);
  }

  if (hasImage) {
    base.push(
      "VISION INSTRUCTION: The user attached a photo. Explain in simple, step-by-step language: (1) What is in the photo? (2) Is this place/item safe or dangerous? (3) What immediate step should the user take? If Urdu, English, or other text, a signboard, medicine label, or document is visible, read and translate/explain it simply."
    );
  }

  return base.join("\n\n");
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; status: number; reply?: string; error?: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, status: res.status, error: errText };
  }

  const data = await res.json();
  const reply = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text || "")
    .join("")
    .trim();

  if (!reply) {
    return { ok: false, status: 502, error: "Empty response from Gemini model" };
  }

  return { ok: true, status: 200, reply };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "GEMINI_API_KEY is not configured in Supabase Edge Function secrets." }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const payload: RequestPayload = await req.json();
    const prompt = (payload.prompt || "").trim();
    const history = Array.isArray(payload.history) ? payload.history : [];
    const pageContext = payload.pageContext || "";
    const imageBase64 = payload.imageBase64 || "";
    const mimeType = payload.mimeType || "image/jpeg";

    if (!prompt && !imageBase64) {
      return new Response(JSON.stringify({ error: "Prompt or image is required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = history
      .filter((m) => m && m.text)
      .slice(-12)
      .map((m) => ({
        role: m.role === "model" ? "model" : "user",
        parts: [{ text: m.text }],
      }));

    const userParts: Array<Record<string, unknown>> = [
      {
        text:
          prompt ||
          "Please analyze this photo for my personal safety. Tell me what is in it, whether it is safe, and what I should do next.",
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
      role: "user",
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

    // Primary model: gemini-2.5-flash-lite
    let result = await callGeminiModel("gemini-2.5-flash-lite", apiKey, requestBody);
    let modelUsed = "gemini-2.5-flash-lite";

    // Automatic fallback: gemini-2.5-flash
    if (!result.ok) {
      result = await callGeminiModel("gemini-2.5-flash", apiKey, requestBody);
      modelUsed = "gemini-2.5-flash";
    }

    if (!result.ok) {
      return new Response(
        JSON.stringify({ error: result.error || "Failed to generate safety response." }),
        {
          status: result.status || 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        reply: result.reply,
        modelUsed,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unexpected server error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
