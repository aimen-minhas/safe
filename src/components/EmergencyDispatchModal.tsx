import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Car,
  Copy,
  ExternalLink,
  Flashlight,
  HeartPulse,
  MessageCircle,
  PhoneCall,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { buildSmsUrl, buildWhatsAppUrl, useSafety } from '../context/SafetyContext';

export const EmergencyDispatchModal: React.FC = () => {
  const { dispatchModal, cancelActiveAlert, contacts, rideTag, medicalId } = useSafety();
  const [beaconActive, setBeaconActive] = useState(false);
  const [beaconPhase, setBeaconPhase] = useState(false);
  const [copiedAlert, setCopiedAlert] = useState(false);
  const torchStreamRef = useRef<MediaStream | null>(null);

  const stopTorch = () => {
    if (torchStreamRef.current) {
      torchStreamRef.current.getTracks().forEach((t) => t.stop());
      torchStreamRef.current = null;
    }
  };

  useEffect(() => {
    if (!dispatchModal.open || !beaconActive) {
      setBeaconPhase(false);
      stopTorch();
      return;
    }

    const interval = window.setInterval(() => {
      setBeaconPhase((prev) => !prev);
    }, 280);

    // Best-effort rear flashlight torch activation on supported mobile browsers
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'environment' } })
        .then(async (stream) => {
          torchStreamRef.current = stream;
          const track = stream.getVideoTracks()[0];
          if (track && 'applyConstraints' in track) {
            try {
              await track.applyConstraints({
                advanced: [{ torch: true } as MediaTrackConstraintSet],
              });
            } catch {
              // Torch constraint unsupported on this device
            }
          }
        })
        .catch(() => {
          // Camera permission unavailable; visual screen strobe still active
        });
    }

    return () => {
      window.clearInterval(interval);
      stopTorch();
    };
  }, [dispatchModal.open, beaconActive]);

  if (!dispatchModal.open || !dispatchModal.event) return null;

  const ev = dispatchModal.event;
  const trimmedRide = rideTag.trim();
  const medParts = [
    medicalId.bloodType ? `Blood: ${medicalId.bloodType}` : '',
    medicalId.allergies.trim() ? `Allergies: ${medicalId.allergies.trim()}` : '',
  ].filter(Boolean);
  const medSummary = medParts.join(' · ');
  const emergencyMessage = `SOS EMERGENCY (${ev.triggerType}): I need immediate help!${
    trimmedRide ? ` Ride Info: ${trimmedRide}.` : ''
  }${medSummary ? ` Medical ID (${medSummary}).` : ''} My live GPS location: ${ev.mapsUrl}`;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md transition-colors duration-150 ${
        beaconActive
          ? beaconPhase
            ? 'bg-[#FF2A5F]/45'
            : 'bg-white/25'
          : 'bg-black/80'
      }`}
    >
      <div className="luxury-glass-crimson w-full max-w-lg rounded-3xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FF2A5F] text-white">
              <AlertOctagon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Emergency Dispatch Active
              </h2>
              <p className="text-xs text-[#FFB3C6]">
                {ev.triggerType} · Stealth Audio Evidence Recording Active
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBeaconActive((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
              beaconActive
                ? 'bg-white text-[#FF2A5F] shadow-lg'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Flashlight className="h-3.5 w-3.5" />
            {beaconActive ? 'Stop Beacon' : 'Strobe Beacon'}
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-black/45 p-4 text-xs text-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular">
              GPS: {ev.lat.toFixed(5)}, {ev.lng.toFixed(5)}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(emergencyMessage);
                    setCopiedAlert(true);
                    window.setTimeout(() => setCopiedAlert(false), 2200);
                  } catch {
                    // Ignore clipboard restriction
                  }
                }}
                className="inline-flex items-center gap-1 text-[#F6E299] hover:underline"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedAlert ? 'Copied Alert!' : 'Copy Full Alert'}
              </button>
              <a
                href={ev.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#00F5D4] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Google Maps
              </a>
            </div>
          </div>
          {trimmedRide && (
            <div className="flex items-center gap-1.5 border-t border-white/10 pt-2 text-[11px] text-[#F6E299]">
              <Car className="h-3.5 w-3.5 shrink-0" />
              <span>Attached Ride Info: {trimmedRide}</span>
            </div>
          )}
          {medSummary && (
            <div className="flex items-center gap-1.5 border-t border-white/10 pt-2 text-[11px] text-[#00F5D4]">
              <HeartPulse className="h-3.5 w-3.5 shrink-0" />
              <span>Medical ID: {medSummary}</span>
            </div>
          )}
        </div>

        <div className="mt-4 space-y-2.5 max-h-60 overflow-y-auto pr-1">
          {contacts.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-semibold text-white">{c.name}</p>
                <p className="font-mono-tabular text-xs text-slate-400">
                  {c.phone} · {c.relation}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={buildWhatsAppUrl(c.phone, emergencyMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#00F5D4] px-3 py-1.5 text-xs font-semibold text-[#07090E] hover:bg-[#3afae0]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <a
                  href={buildSmsUrl(c.phone, emergencyMessage)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#F6E299] hover:bg-[#D4AF37]/25"
                >
                  <Send className="h-3.5 w-3.5" />
                  SMS
                </a>
                <a
                  href={`tel:${c.phone}`}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#FF2A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#ff4271]"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Call
                </a>
              </div>
            </div>
          ))}

          {contacts.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-300">
              No personal trusted contacts saved. Dial emergency services directly:
              <div className="mt-2.5 flex gap-2">
                <a
                  href="tel:15"
                  className="rounded-xl bg-[#FF2A5F] px-3.5 py-2 font-semibold text-white"
                >
                  Call Police 15
                </a>
                <a
                  href="tel:1122"
                  className="rounded-xl bg-[#D4AF37] px-3.5 py-2 font-semibold text-[#07090E]"
                >
                  Call Rescue 1122
                </a>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setBeaconActive(false);
            cancelActiveAlert();
          }}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#00F5D4]/45 bg-[#00F5D4]/15 px-5 py-3 text-sm font-semibold text-[#00F5D4] transition hover:bg-[#00F5D4]/25"
        >
          <ShieldCheck className="h-4 w-4" />
          I&apos;m Safe / Cancel Alert
        </button>
      </div>
    </div>
  );
};
