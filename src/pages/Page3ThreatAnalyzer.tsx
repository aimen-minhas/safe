import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ImagePlus,
  Loader2,
  Navigation,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { compressImageToBase64, invokeGeminiChat } from '../lib/aiClient';
import { getDistanceMeters } from '../lib/hardware';

export const Page3ThreatAnalyzer: React.FC = () => {
  const { activeCoords, zones } = useSafety();
  const [queryText, setQueryText] = useState('');
  const [score, setScore] = useState<number | null>(null);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const extractSafetyScore = (reply: string): number | null => {
    const match =
      reply.match(/(\d{1,3})\s*(?:\/|out of)\s*100/i) ||
      reply.match(/Safety\s*Score[:\s*]+(\d{1,3})/i);
    if (!match) return null;
    const val = Number(match[1]);
    return val >= 0 && val <= 100 ? val : null;
  };

  const runThreatAnalysis = async (
    customPrompt: string,
    photo?: { base64: string; previewDataUrl: string; mimeType: 'image/jpeg' }
  ) => {
    setErrorMsg(null);
    setLoading(true);
    if (photo) setPhotoPreview(photo.previewDataUrl);

    try {
      const zoneSummary = zones
        .map((z) => `${z.name} (${z.category}, score ${z.safetyScore}/100, ${z.lighting})`)
        .join('; ');

      const res = await invokeGeminiChat({
        prompt: `[User GPS: ${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(
          5
        )}]\nNearby mapped zones: ${zoneSummary}\n\nRequest: ${customPrompt}\nPlease include a numeric Safety Score: XX/100 and a specific safe alternative route.`,
        history: [],
        pageContext: 'page-3-threats',
        imageBase64: photo?.base64,
        mimeType: photo?.mimeType,
      });

      setAnalysis(res.reply);
      setScore(extractSafetyScore(res.reply) ?? 72);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Threat analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file, 1024, 0.7);
      await runThreatAnalysis(
        queryText.trim() ||
          'Analyze this street or area photo, provide a 0-100 Safety Score, and recommend a safe alternative route.',
        compressed
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process street photo.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="luxury-glass rounded-2xl p-6">
        <p className="text-xs font-medium text-[#00F5D4]">Real-Time Perimeter Intelligence</p>
        <h1 className="font-display mt-1 text-2xl font-semibold text-white">
          Area Threat Analyzer &amp; Safe Route Scoring
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Inspect mapped zones near your coordinates or scan any street photo with AI Vision to receive a 0–100 Safety Score and alternate path.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* AI Threat Scanner Panel */}
        <div className="luxury-glass-gold rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              AI Street &amp; Zone Threat Analyzer
            </h2>
            <Sparkles className="h-5 w-5 text-[#D4AF37]" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!queryText.trim()) return;
              void runThreatAnalysis(queryText.trim());
            }}
            className="mt-4 space-y-3"
          >
            <textarea
              rows={3}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Describe the street, intersection, lighting, or situation (e.g., Dark underpass near railway line at 11 PM)..."
              className="w-full rounded-xl border border-white/15 bg-white/5 p-3.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />

            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handlePhoto}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhoto}
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={loading || !queryText.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#07090E] transition hover:bg-[#e5c24f] disabled:opacity-40"
              >
                <Navigation className="h-4 w-4" />
                Score Area &amp; Suggest Route
              </button>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-4 py-2.5 text-xs font-medium text-[#00F5D4] hover:bg-[#00F5D4]/20"
              >
                <Camera className="h-4 w-4" />
                Camera Kholo
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                <ImagePlus className="h-4 w-4" />
                Photo Bhejo
              </button>
            </div>
          </form>

          {loading && (
            <div className="mt-5 flex items-center gap-2 text-sm text-[#00F5D4]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Computing threat telemetry &amp; safer route...
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 p-3 text-xs text-[#FF8CA8]">
              {errorMsg}
            </div>
          )}

          {analysis && !loading && (
            <div className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-black/45 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs text-slate-400">Computed Safety Score</p>
                  <p
                    className={`font-mono-tabular text-3xl font-bold ${
                      (score ?? 70) >= 75
                        ? 'text-[#00F5D4]'
                        : (score ?? 70) >= 50
                          ? 'text-[#D4AF37]'
                          : 'text-[#FF2A5F]'
                    }`}
                  >
                    {score ?? '--'} / 100
                  </p>
                </div>
                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt="Analyzed street"
                    referrerPolicy="no-referrer"
                    className="h-16 w-24 rounded-xl border border-white/15 object-cover"
                  />
                )}
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {analysis}
              </p>
            </div>
          )}
        </div>

        {/* Nearby Mapped Zones */}
        <div className="luxury-glass rounded-2xl p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-white">
            Nearby Zones Around Your GPS
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Click any zone to run instant AI Threat Analyzer breakdown
          </p>

          <div className="mt-4 space-y-3">
            {zones.map((z) => {
              const dist = Math.round(
                getDistanceMeters(activeCoords.lat, activeCoords.lng, z.lat, z.lng)
              );
              const isCaution = z.category === 'caution';
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() =>
                    void runThreatAnalysis(
                      `Analyze "${z.name}" (${z.lighting}, ${dist}m away, current rating ${z.safetyScore}/100). Is it safe right now and what is the safest route?`
                    )
                  }
                  className="w-full rounded-xl border border-white/10 bg-white/[0.02] p-4 text-left transition hover:border-[#D4AF37]/40 hover:bg-white/[0.05]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {isCaution ? (
                          <AlertTriangle className="h-4 w-4 text-[#FF2A5F]" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-[#00F5D4]" />
                        )}
                        <span className="text-sm font-semibold text-white">{z.name}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {z.lighting} · <span className="font-mono-tabular">{dist}m away</span>
                      </p>
                    </div>
                    <span
                      className={`font-mono-tabular text-sm font-bold ${
                        isCaution ? 'text-[#FF2A5F]' : 'text-[#00F5D4]'
                      }`}
                    >
                      {z.safetyScore}/100
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
