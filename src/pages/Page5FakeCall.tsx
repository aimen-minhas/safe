import React, { useEffect, useState } from 'react';
import {
  Loader2,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { invokeGeminiChat } from '../lib/aiClient';
import {
  detectSpeechLang,
  speakText,
  startRingtone,
  stopRingtone,
  stopSpeaking,
} from '../lib/hardware';

type CallPhase = 'idle' | 'ringing' | 'connected';

export const Page5FakeCall: React.FC = () => {
  const [callerName, setCallerName] = useState('Ammi (Home)');
  const [callerLabel, setCallerLabel] = useState('Mobile · Lahore');
  const [delaySec, setDelaySec] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [callPhase, setCallPhase] = useState<CallPhase>('idle');
  const [callDuration, setCallDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);

  const [scenario, setScenario] = useState('Need to leave an uncomfortable ride or gathering');
  const [scriptLang, setScriptLang] = useState('Roman Urdu');
  const [scriptText, setScriptText] = useState<string | null>(null);
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopRingtone();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setCallPhase('ringing');
      startRingtone();
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [countdown]);

  useEffect(() => {
    if (callPhase !== 'connected') return;
    const id = window.setInterval(() => setCallDuration((d) => d + 1), 1000);
    return () => clearInterval(id);
  }, [callPhase]);

  const triggerFakeCall = () => {
    stopRingtone();
    setCallDuration(0);
    if (delaySec === 0) {
      setCallPhase('ringing');
      startRingtone();
    } else {
      setCountdown(delaySec);
    }
  };

  const answerCall = () => {
    stopRingtone();
    setCallDuration(0);
    setCallPhase('connected');
    if (scriptText) {
      speakText(scriptText, detectSpeechLang(scriptText));
    }
  };

  const endCall = () => {
    stopRingtone();
    stopSpeaking();
    setCountdown(null);
    setCallPhase('idle');
    setCallDuration(0);
  };

  const generateEscapeScript = async () => {
    setScriptLoading(true);
    setScriptError(null);
    try {
      const res = await invokeGeminiChat({
        prompt: `Write a natural, convincing 3-line phone call excuse script in ${scriptLang} for this situation: "${scenario}". Keep it easy to read aloud immediately.`,
        history: [],
        pageContext: 'page-5-fakecall',
      });
      setScriptText(res.reply);
    } catch (err) {
      setScriptError(err instanceof Error ? err.message : 'Unable to generate script.');
    } finally {
      setScriptLoading(false);
    }
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div className="luxury-glass rounded-2xl p-6">
        <p className="text-xs font-medium text-[#D4AF37]">Discreet Social Exit Tool</p>
        <h1 className="font-display mt-1 text-2xl font-semibold text-white">
          Fake Call Escape &amp; Alibi Studio
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Schedule a realistic incoming phone call with authentic ringtone audio and AI-crafted excuses in your language.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Call Configurator */}
        <div className="luxury-glass rounded-2xl p-6 lg:col-span-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Caller Configuration</h2>

          <div>
            <label className="text-xs font-medium text-slate-300">Caller Display Name</label>
            <input
              type="text"
              value={callerName}
              onChange={(e) => setCallerName(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {['Ammi (Home)', 'Abbu', 'Office Lead', 'Brother'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCallerName(preset)}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:border-[#D4AF37]/40 hover:text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300">Caller Subtitle</label>
            <input
              type="text"
              value={callerLabel}
              onChange={(e) => setCallerLabel(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300">Trigger Timing</label>
            <div className="mt-1.5 flex gap-2">
              {[
                { label: 'Ring Now', value: 0 },
                { label: 'In 5 sec', value: 5 },
                { label: 'In 15 sec', value: 15 },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDelaySec(opt.value)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-medium transition ${
                    delaySec === opt.value
                      ? 'bg-[#D4AF37] text-[#07090E]'
                      : 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={triggerFakeCall}
              disabled={callPhase !== 'idle' || countdown !== null}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00F5D4] px-5 py-3 text-sm font-semibold text-[#07090E] transition hover:bg-[#3afae0] disabled:opacity-50"
            >
              <PhoneIncoming className="h-4 w-4" />
              {countdown !== null ? `Ringing in ${countdown}s...` : 'Trigger Incoming Call'}
            </button>
            {countdown !== null && (
              <button
                type="button"
                onClick={() => setCountdown(null)}
                className="rounded-xl border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 px-4 py-3 text-sm font-semibold text-[#FF8CA8] hover:bg-[#FF2A5F]/25"
              >
                Cancel
              </button>
            )}
          </div>

          {/* AI Escape Script Writer */}
          <div className="border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#D4AF37]">
                AI Escape Script Writer
              </h3>
              <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            </div>

            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                placeholder="Situation..."
                className="h-9 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                {['Roman Urdu', 'Urdu', 'English'].map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setScriptLang(l)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      scriptLang === l
                        ? 'bg-[#D4AF37]/25 text-[#F6E299] border border-[#D4AF37]/50'
                        : 'border border-white/15 text-slate-400'
                    }`}
                  >
                    {l}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void generateEscapeScript()}
                  disabled={scriptLoading}
                  className="ml-auto rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#07090E] hover:bg-[#e5c24f]"
                >
                  {scriptLoading ? 'Writing...' : 'Write Excuse'}
                </button>
              </div>
            </div>

            {scriptLoading && (
              <div className="mt-3 flex items-center gap-2 text-xs text-[#00F5D4]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Crafting natural script...
              </div>
            )}
            {scriptError && <p className="mt-2 text-xs text-[#FF8CA8]">{scriptError}</p>}
            {scriptText && (
              <div className="mt-3 rounded-xl border border-white/10 bg-black/45 p-3.5 text-xs leading-relaxed text-slate-200">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-semibold text-[#00F5D4]">Alibi Lines</span>
                  <button
                    type="button"
                    onClick={() => speakText(scriptText, detectSpeechLang(scriptText))}
                    className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Play Voice
                  </button>
                </div>
                <p className="whitespace-pre-wrap">{scriptText}</p>
              </div>
            )}
          </div>
        </div>

        {/* Realistic Dark Phone Screen Simulator */}
        <div className="luxury-glass-gold flex items-center justify-center rounded-2xl p-6 lg:col-span-6">
          <div className="flex h-[500px] w-full max-w-[320px] flex-col justify-between rounded-[36px] border-2 border-white/15 bg-[#05070C] p-6 shadow-2xl">
            <div className="text-center">
              <p className="text-xs text-slate-400">
                {callPhase === 'idle'
                  ? 'Phone Standby'
                  : callPhase === 'ringing'
                    ? 'Incoming Call...'
                    : `Connected · ${formatDuration(callDuration)}`}
              </p>
              <div className="mx-auto mt-6 flex h-20 w-20 items-center justify-center rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 text-2xl font-semibold text-[#D4AF37]">
                {callerName.slice(0, 1).toUpperCase()}
              </div>
              <h3 className="font-display mt-4 text-xl font-semibold text-white">{callerName}</h3>
              <p className="mt-1 text-xs text-slate-400">{callerLabel}</p>
            </div>

            {callPhase === 'idle' && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center text-xs text-slate-400">
                Tap &ldquo;Trigger Incoming Call&rdquo; to display a full interactive call screen.
              </div>
            )}

            {callPhase === 'ringing' && (
              <div className="flex items-center justify-around pb-3">
                <button
                  type="button"
                  onClick={endCall}
                  className="flex h-14 w-14 flex-col items-center justify-center rounded-full bg-[#FF2A5F] text-white shadow-lg shadow-[#FF2A5F]/30"
                  aria-label="Decline call"
                >
                  <PhoneOff className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={answerCall}
                  className="flex h-14 w-14 flex-col items-center justify-center rounded-full bg-[#00F5D4] text-[#07090E] shadow-lg shadow-[#00F5D4]/30"
                  aria-label="Answer call"
                >
                  <Phone className="h-6 w-6" />
                </button>
              </div>
            )}

            {callPhase === 'connected' && (
              <div className="space-y-5 pb-2">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMuted(!muted)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border py-3 text-xs ${
                      muted
                        ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    <MicOff className="h-4 w-4" />
                    {muted ? 'Muted' : 'Mute'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeaker(!speaker)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border py-3 text-xs ${
                      speaker
                        ? 'border-[#00F5D4] bg-[#00F5D4]/20 text-[#00F5D4]'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    <Volume2 className="h-4 w-4" />
                    Speaker
                  </button>
                </div>
                <button
                  type="button"
                  onClick={endCall}
                  className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FF2A5F] text-white"
                  aria-label="End call"
                >
                  <PhoneOff className="h-6 w-6" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
