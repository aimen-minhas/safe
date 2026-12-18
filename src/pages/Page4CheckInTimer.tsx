import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Fingerprint,
  Home,
  Loader2,
  MessageCircle,
  Play,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  buildMapsUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  useSafety,
} from '../context/SafetyContext';
import { invokeGeminiChat } from '../lib/aiClient';
import { getDistanceMeters } from '../lib/hardware';

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const Page4CheckInTimer: React.FC = () => {
  const {
    checkIn,
    startCheckIn,
    extendCheckIn,
    completeCheckInSafe,
    activeCoords,
    homeGeoFence,
    contacts,
    setCurrentPage,
    prefilledCheckIn,
    clearPrefilledCheckIn,
    triggerLoudSOS,
  } = useSafety();

  const [minutesInput, setMinutesInput] = useState(20);
  const [destInput, setDestInput] = useState('Home');
  const [buddyDraft, setBuddyDraft] = useState('');
  const [buddyLoading, setBuddyLoading] = useState(false);
  const [buddyError, setBuddyError] = useState<string | null>(null);
  const [deadManHolding, setDeadManHolding] = useState(false);
  const [deadManGraceSec, setDeadManGraceSec] = useState<number | null>(null);

  useEffect(() => {
    if (!prefilledCheckIn) return;
    if (!checkIn.active) {
      setDestInput(prefilledCheckIn.destination);
      setMinutesInput(prefilledCheckIn.minutes);
    }
    clearPrefilledCheckIn();
  }, [prefilledCheckIn, checkIn.active, clearPrefilledCheckIn]);

  useEffect(() => {
    if (deadManGraceSec === null) return;
    if (deadManGraceSec <= 0) {
      setDeadManGraceSec(null);
      triggerLoudSOS(
        "Dead-Man's Switch",
        `Safety grip released en route to ${destInput || 'Destination'} without disarming in 5s`
      );
      return;
    }
    const timer = window.setTimeout(() => {
      setDeadManGraceSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [deadManGraceSec, destInput, triggerLoudSOS]);

  const handleDeadManPressStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture unsupported
      }
    }
    setDeadManGraceSec(null);
    setDeadManHolding(true);
  };

  const handleDeadManRelease = () => {
    if (!deadManHolding) return;
    setDeadManHolding(false);
    setDeadManGraceSec(5);
  };

  const mapsUrl = buildMapsUrl(activeCoords.lat, activeCoords.lng);
  const primaryContact = contacts[0];

  const homeDistanceMeters = homeGeoFence
    ? Math.round(
        getDistanceMeters(activeCoords.lat, activeCoords.lng, homeGeoFence.lat, homeGeoFence.lng)
      )
    : null;

  const generateCheckInDraft = async (tone: string) => {
    setBuddyLoading(true);
    setBuddyError(null);
    try {
      const res = await invokeGeminiChat({
        prompt: `Draft a short, warm, reassuring check-in message (${tone}) for my family. Destination: ${
          destInput || 'Home'
        }. ETA: ${
          checkIn.active ? Math.ceil(checkIn.remainingSeconds / 60) : minutesInput
        } minutes. Include this live GPS link: ${mapsUrl}`,
        history: [],
        pageContext: 'page-4-checkin',
      });
      setBuddyDraft(res.reply);
    } catch (err) {
      setBuddyError(err instanceof Error ? err.message : 'Unable to draft message.');
    } finally {
      setBuddyLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="luxury-glass rounded-2xl p-6">
        <p className="text-xs font-medium text-[#00F5D4]">Automated Arrival Protection</p>
        <h1 className="font-display mt-1 text-2xl font-semibold text-white">
          Safe Check-In Timer &amp; Companion Tracker
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Start a countdown for any trip. If you do not check in before time expires, SafeRoute 3D logs a Check-In Auto-Alert and prepares immediate dispatch.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Countdown Timer Control */}
        <div className="luxury-glass-gold rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Trip Countdown</h2>
            <Clock className="h-5 w-5 text-[#D4AF37]" />
          </div>

          <div className="my-6 flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/45 py-8">
            <span className="text-xs text-slate-400">
              {checkIn.active ? `Heading to ${checkIn.destination}` : 'Timer Standby'}
            </span>
            <p className="font-mono-tabular mt-2 text-5xl font-bold tracking-tight text-white">
              {formatTimer(checkIn.active ? checkIn.remainingSeconds : minutesInput * 60)}
            </p>
            {checkIn.active && (
              <p className="mt-2 text-xs text-[#00F5D4]">
                Active protection running across all pages
              </p>
            )}
          </div>

          {!checkIn.active ? (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-300">Destination</label>
                <input
                  type="text"
                  value={destInput}
                  onChange={(e) => setDestInput(e.target.value)}
                  placeholder="e.g., Home, University Hostel, Office"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300">Duration Presets</label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {[10, 20, 30, 45].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinutesInput(m)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        minutesInput === m
                          ? 'bg-[#D4AF37] text-[#07090E]'
                          : 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => startCheckIn(minutesInput, destInput)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00F5D4] px-5 py-3 text-sm font-semibold text-[#07090E] transition hover:bg-[#3afae0]"
              >
                <Play className="h-4 w-4" />
                Start Safe Check-In Timer
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => extendCheckIn(10)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-4 py-3 text-sm font-semibold text-[#F6E299] hover:bg-[#D4AF37]/25"
              >
                <Plus className="h-4 w-4" />
                +10 Min
              </button>
              <button
                type="button"
                onClick={completeCheckInSafe}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#00F5D4] px-4 py-3 text-sm font-semibold text-[#07090E] hover:bg-[#3afae0]"
              >
                <CheckCircle2 className="h-4 w-4" />
                I&apos;ve Arrived Safe
              </button>
            </div>
          )}

          {/* Geo-Fenced Home Proximity Status */}
          <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Home className="h-4 w-4 text-[#D4AF37]" />
                <span className="text-xs font-semibold text-white">Geo-Fenced Arrived Safe</span>
              </div>
              {!homeGeoFence && (
                <button
                  type="button"
                  onClick={() => setCurrentPage(7)}
                  className="text-xs font-medium text-[#00F5D4] hover:underline"
                >
                  Set Home GPS
                </button>
              )}
            </div>
            {homeGeoFence ? (
              <p className="mt-1.5 text-xs text-slate-300">
                Distance to {homeGeoFence.label}:{' '}
                <span className="font-mono-tabular font-semibold text-[#00F5D4]">
                  {homeDistanceMeters}m
                </span>{' '}
                (triggers automatic arrival alert within {homeGeoFence.radiusMeters}m)
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-400">
                Save your Home GPS in Settings (Page 7) for automatic geo-fenced arrival detection.
              </p>
            )}
          </div>
        </div>

        {/* AI Check-In Buddy */}
        <div className="luxury-glass rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">AI Check-In Buddy</h2>
              <p className="text-xs text-slate-400">
                Auto-drafts reassuring status updates with your live Google Maps link
              </p>
            </div>
            <Sparkles className="h-5 w-5 text-[#00F5D4]" />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void generateCheckInDraft('Warm & Reassuring in English')}
              className="rounded-xl border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-3.5 py-2 text-xs font-medium text-[#00F5D4] hover:bg-[#00F5D4]/20"
            >
              Draft Reassuring Update
            </button>
            <button
              type="button"
              onClick={() => void generateCheckInDraft('Brief & Direct in English')}
              className="rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3.5 py-2 text-xs font-medium text-[#F6E299] hover:bg-[#D4AF37]/20"
            >
              Draft Brief Update
            </button>
            <button
              type="button"
              onClick={() => void generateCheckInDraft('Formal & Detailed in English')}
              className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              Draft Detailed Update
            </button>
          </div>

          {buddyLoading && (
            <div className="mt-4 flex items-center gap-2 text-xs text-[#00F5D4]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Writing reassuring check-in message...
            </div>
          )}

          {buddyError && (
            <div className="mt-4 rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 p-3 text-xs text-[#FF8CA8]">
              {buddyError}
            </div>
          )}

          <textarea
            rows={5}
            value={
              buddyDraft ||
              `I am on my way safely to ${destInput || 'Home'}. Here is my live location: ${mapsUrl}`
            }
            onChange={(e) => setBuddyDraft(e.target.value)}
            className="mt-4 w-full rounded-xl border border-white/15 bg-black/40 p-3.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
          />

          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={
                primaryContact
                  ? buildWhatsAppUrl(
                      primaryContact.phone,
                      buddyDraft ||
                        `I am on my way safely to ${destInput || 'Home'}. Live location: ${mapsUrl}`
                    )
                  : `https://wa.me/?text=${encodeURIComponent(
                      buddyDraft || `My live location: ${mapsUrl}`
                    )}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00F5D4] px-4 py-2.5 text-xs font-semibold text-[#07090E] transition hover:bg-[#3afae0] whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" />
              Send on WhatsApp
            </a>
            {primaryContact && (
              <a
                href={buildSmsUrl(
                  primaryContact.phone,
                  buddyDraft || `Safe Check-In: ${mapsUrl}`
                )}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-4 py-2.5 text-xs font-semibold text-[#F6E299] transition hover:bg-[#D4AF37]/25 whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                Send via SMS
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Hold-to-Stay-Safe Dead-Man's Switch */}
      <section className="luxury-glass-crimson rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#FF2A5F]" />
              <h2 className="font-display text-lg font-semibold text-white">
                Hold-to-Stay-Safe (Dead-Man&apos;s Switch)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Press and hold the safety pad while walking through an unsafe street. If your grip
              is released or your phone is dropped, you have 5 seconds to confirm you are safe
              before Loud SOS &amp; Stealth Audio Evidence activate automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {deadManGraceSec !== null ? (
              <button
                type="button"
                onClick={() => setDeadManGraceSec(null)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#00F5D4] px-6 py-3 text-sm font-bold text-[#07090E] shadow-lg shadow-[#00F5D4]/30 transition hover:bg-[#3afae0] whitespace-nowrap"
              >
                <CheckCircle2 className="h-5 w-5" />
                I&apos;m OK — Cancel SOS ({deadManGraceSec}s)
              </button>
            ) : (
              <button
                type="button"
                onPointerDown={handleDeadManPressStart}
                onPointerUp={handleDeadManRelease}
                onPointerCancel={handleDeadManRelease}
                className={`inline-flex min-h-[48px] select-none touch-none items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold transition whitespace-nowrap ${
                  deadManHolding
                    ? 'border border-[#00F5D4] bg-[#00F5D4]/25 text-[#00F5D4] shadow-lg shadow-[#00F5D4]/25 scale-[0.98]'
                    : 'bg-[#FF2A5F] text-white shadow-lg shadow-[#FF2A5F]/30 hover:bg-[#ff4271]'
                }`}
              >
                <Fingerprint className="h-5 w-5" />
                {deadManHolding
                  ? 'Armed — Keep Holding (Release starts 5s SOS)'
                  : 'Hold While Walking Safe'}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
