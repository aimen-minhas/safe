import React, { useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Loader2,
  MapPin,
  PhoneCall,
  Shield,
  Sparkles,
} from 'lucide-react';
import { buildMapsUrl, buildWhatsAppUrl, useSafety } from '../context/SafetyContext';
import { compressImageToBase64, invokeGeminiChat } from '../lib/aiClient';

const EMERGENCY_SERVICES = [
  {
    id: 'police',
    name: 'Police Emergency (Madadgar 15)',
    number: '15',
    coverage: '24/7 Rapid Police Patrol & Crime Dispatch',
    accent: 'text-[#D4AF37]',
  },
  {
    id: 'rescue',
    name: 'Rescue Emergency Service',
    number: '1122',
    coverage: 'Ambulance, Fire, Road Accident & Trauma Rescue',
    accent: 'text-[#00F5D4]',
  },
  {
    id: 'edhi',
    name: 'Edhi Ambulance Network',
    number: '115',
    coverage: 'Nationwide 24/7 Ambulance & Emergency Aid',
    accent: 'text-[#00F5D4]',
  },
  {
    id: 'women',
    name: 'Women Safety Helpline',
    number: '1043',
    coverage: 'Harassment, Domestic Safety & Legal Protection',
    accent: 'text-[#D4AF37]',
  },
  {
    id: 'motorway',
    name: 'Motorway & Highway Police',
    number: '130',
    coverage: 'Highway Breakdown, Stranded Vehicle & Patrol',
    accent: 'text-[#00F5D4]',
  },
  {
    id: 'global',
    name: 'International GSM Emergency',
    number: '112',
    coverage: 'Works across mobile networks worldwide (or 911 in US/CA)',
    accent: 'text-[#FF2A5F]',
  },
];

export const Page6EmergencyDir: React.FC = () => {
  const { activeCoords, contacts } = useSafety();
  const [emergencyDesc, setEmergencyDesc] = useState('');
  const [triageReply, setTriageReply] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const mapsUrl = buildMapsUrl(activeCoords.lat, activeCoords.lng);

  const runEmergencyTriage = async (
    text: string,
    photo?: { base64: string; previewDataUrl: string; mimeType: 'image/jpeg' }
  ) => {
    setLoading(true);
    setErrorMsg(null);
    if (photo) setPhotoPreview(photo.previewDataUrl);

    try {
      const res = await invokeGeminiChat({
        prompt: `[User GPS: ${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(
          5
        )} | Maps: ${mapsUrl}]\nEmergency situation: ${text}\nPlease identify the EXACT emergency number to call and tell me word-for-word what to say to the operator.`,
        history: [],
        pageContext: 'page-6-directory',
        imageBase64: photo?.base64,
        mimeType: photo?.mimeType,
      });
      setTriageReply(res.reply);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Emergency triage failed.');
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
      await runEmergencyTriage(
        emergencyDesc.trim() ||
          'Analyze this photo (medicine, injury, signboard, or document), explain what it is simply, tell me which emergency number to call, and what to say to the operator.',
        compressed
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process photo.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="luxury-glass rounded-2xl p-6">
        <p className="text-xs font-medium text-[#FF2A5F]">Instant Dispatch &amp; AI Triage</p>
        <h1 className="font-display mt-1 text-2xl font-semibold text-white">
          Emergency Directory &amp; Triage Hub
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          One-tap official emergency dialing plus AI triage that reads medicine labels, injuries, or situations and tells you the exact number and operator script.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Direct Hotlines */}
        <div className="space-y-3 lg:col-span-6">
          {EMERGENCY_SERVICES.map((svc) => (
            <div
              key={svc.id}
              className="luxury-glass flex items-center justify-between gap-4 rounded-2xl p-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Shield className={`h-4 w-4 shrink-0 ${svc.accent}`} />
                  <h2 className="truncate text-sm font-semibold text-white">{svc.name}</h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">{svc.coverage}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`tel:${svc.number}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF2A5F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#ff4271] whitespace-nowrap"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Call {svc.number}
                </a>
                <a
                  href={
                    contacts[0]
                      ? buildWhatsAppUrl(
                          contacts[0].phone,
                          `Emergency: Calling ${svc.name} (${svc.number}). My GPS: ${mapsUrl}`
                        )
                      : `https://wa.me/?text=${encodeURIComponent(
                          `Emergency: Calling ${svc.name} (${svc.number}). My GPS: ${mapsUrl}`
                        )}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:border-[#D4AF37]/45 hover:text-[#D4AF37]"
                  title="Share GPS to trusted contact"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  GPS
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* AI Emergency Helper */}
        <div className="luxury-glass-gold rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                AI Emergency Helper
              </h2>
              <p className="text-xs text-slate-400">
                Describe the situation or upload a photo of medicine, injury, or document
              </p>
            </div>
            <Sparkles className="h-5 w-5 text-[#D4AF37]" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!emergencyDesc.trim()) return;
              void runEmergencyTriage(emergencyDesc.trim());
            }}
            className="mt-4 space-y-3"
          >
            <textarea
              rows={3}
              value={emergencyDesc}
              onChange={(e) => setEmergencyDesc(e.target.value)}
              placeholder="e.g., Someone fainted near Mall Road, or check this medicine label..."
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

            <div className="flex flex-wrap gap-2.5">
              <button
                type="submit"
                disabled={loading || !emergencyDesc.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#07090E] hover:bg-[#e5c24f] disabled:opacity-40"
              >
                Get Number &amp; Operator Script
              </button>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-4 py-2.5 text-xs font-medium text-[#00F5D4] hover:bg-[#00F5D4]/20"
              >
                <Camera className="h-4 w-4" />
                Open Camera
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                <ImagePlus className="h-4 w-4" />
                Upload Photo
              </button>
            </div>
          </form>

          {loading && (
            <div className="mt-5 flex items-center gap-2 text-sm text-[#00F5D4]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Identifying exact emergency helpline &amp; operator script...
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 p-3 text-xs text-[#FF8CA8]">
              {errorMsg}
            </div>
          )}

          {triageReply && !loading && (
            <div className="mt-5 space-y-3 rounded-2xl border border-white/10 bg-black/45 p-5">
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Emergency triage photo"
                  referrerPolicy="no-referrer"
                  className="max-h-40 rounded-xl border border-white/15 object-cover"
                />
              )}
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
                {triageReply}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
