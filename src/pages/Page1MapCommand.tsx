import React from 'react';
import {
  AlertOctagon,
  BatteryWarning,
  BellOff,
  Car,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  Mic,
  MicOff,
  Radio,
  Share2,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { LiveSafetyMap } from '../components/LiveSafetyMap';
import { ThreeCityHeader } from '../components/ThreeCityHeader';
import { buildMapsUrl, buildWhatsAppUrl, useSafety } from '../context/SafetyContext';

export const Page1MapCommand: React.FC = () => {
  const {
    demoCity,
    setDemoCity,
    gpsStatus,
    activeCoords,
    triggerLoudSOS,
    triggerSilentSOS,
    voiceGuardEnabled,
    setVoiceGuardEnabled,
    voiceGuardListening,
    voiceGuardTranscript,
    voiceGuardError,
    testVoiceSOS,
    shakeGuardEnabled,
    toggleShakeGuard,
    simulateShakeSOS,
    isRecordingAudio,
    recordingSeconds,
    startStealthRecording,
    stopStealthRecording,
    evidenceList,
    deleteEvidence,
    sosHistory,
    clearSosHistory,
    triggerLowBatteryAlert,
    setAiDrawerOpen,
    contacts,
    rideTag,
    setRideTag,
    shareLiveLocation,
    medicalId,
  } = useSafety();

  const handleExportIncidentReport = () => {
    const lines: string[] = [
      '============================================================',
      'SAFEROUTE 3D — OFFICIAL SOS INCIDENT & EVIDENCE AUDIT REPORT',
      '============================================================',
      `Generated: ${new Date().toLocaleString()}`,
      `Current Coordinates: ${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(5)}`,
      `Live Maps Link: ${buildMapsUrl(activeCoords.lat, activeCoords.lng)}`,
      rideTag.trim() ? `Active Ride / Vehicle Tag: ${rideTag.trim()}` : 'Active Ride Tag: None',
      '',
      '--- EMERGENCY MEDICAL ID ---',
      `Name: ${medicalId.fullName || 'Not set'}`,
      `Blood Group: ${medicalId.bloodType || 'Not set'}`,
      `Allergies / Conditions: ${medicalId.allergies || 'None reported'}`,
      `Medical Notes: ${medicalId.emergencyNote || 'None'}`,
      '',
      '--- TRUSTED CONTACTS ---',
      ...(contacts.length > 0
        ? contacts.map((c, idx) => `${idx + 1}. ${c.name} (${c.relation}) — ${c.phone}`)
        : ['No trusted contacts saved']),
      '',
      `--- SOS AUDIT HISTORY (${sosHistory.length} EVENTS) ---`,
      ...(sosHistory.length > 0
        ? sosHistory.map(
            (ev, idx) =>
              `${idx + 1}. [${new Date(ev.timestamp).toLocaleString()}] ${ev.triggerType}\n` +
              `   GPS: ${ev.lat.toFixed(5)}, ${ev.lng.toFixed(5)} (${ev.mapsUrl})\n` +
              `   Recipients: ${ev.recipients}${ev.note ? `\n   Note: ${ev.note}` : ''}`
          )
        : ['No SOS triggers recorded']),
      '',
      `--- STEALTH AUDIO EVIDENCE VAULT (${evidenceList.length} CLIPS) ---`,
      ...(evidenceList.length > 0
        ? evidenceList.map(
            (rec, idx) =>
              `${idx + 1}. [${new Date(rec.createdAt).toLocaleString()}] ${rec.triggerSource} — ${
                rec.durationSec
              }s @ ${buildMapsUrl(rec.lat, rec.lng)}`
          )
        : ['No audio clips recorded']),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saferoute-incident-report-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleShareEvidence = async (ev: (typeof evidenceList)[number]) => {
    const mapsUrl = buildMapsUrl(ev.lat, ev.lng);
    const shareText = `SafeRoute 3D Stealth Audio Evidence recorded at ${new Date(
      ev.createdAt
    ).toLocaleString()}. Location: ${mapsUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'SafeRoute 3D Evidence',
          text: shareText,
          url: mapsUrl,
        });
        return;
      } catch {
        // Fallback to WhatsApp link
      }
    }

    const phone = contacts[0]?.phone || '';
    const waUrl = phone
      ? buildWhatsAppUrl(phone, shareText)
      : `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    const a = document.createElement('a');
    a.href = waUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-6">
      {/* 3D City Wireframe Decorative Header */}
      <ThreeCityHeader
        accentLabel="Live Command & 3D Threat Perimeter"
        title="SafeRoute 3D Navigation Command"
        subtitle="Real-time street mapping, hands-free voice protection, stealth audio evidence capture, and instant emergency dispatch."
      />

      {/* Demo Mode + Location Bar */}
      <div className="luxury-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <MapPin className="h-4 w-4 text-[#D4AF37]" />
          <span className="text-sm font-medium text-white">Location Mode</span>
          {gpsStatus === 'demo' && (
            <span className="rounded-md border border-[#D4AF37]/60 bg-[#D4AF37]/20 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-[#F6E299]">
              DEMO LOCATION
            </span>
          )}
          <span className="font-mono-tabular text-xs text-slate-400">
            {activeCoords.lat.toFixed(5)}, {activeCoords.lng.toFixed(5)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-black/40 p-1">
          <button
            type="button"
            onClick={() => setDemoCity('live')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
              demoCity === 'live'
                ? 'bg-[#00F5D4]/20 text-[#00F5D4] border border-[#00F5D4]/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Live GPS
          </button>
          <button
            type="button"
            onClick={() => setDemoCity('lahore')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
              demoCity === 'lahore'
                ? 'bg-[#D4AF37]/25 text-[#F6E299] border border-[#D4AF37]/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Demo: Lahore
          </button>
          <button
            type="button"
            onClick={() => setDemoCity('karachi')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
              demoCity === 'karachi'
                ? 'bg-[#D4AF37]/25 text-[#F6E299] border border-[#D4AF37]/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Demo: Karachi
          </button>
        </div>

        <button
          type="button"
          onClick={() => void shareLiveLocation()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#00F5D4]/40 bg-[#00F5D4]/15 px-3.5 py-2 text-xs font-semibold text-[#00F5D4] transition hover:bg-[#00F5D4]/25 whitespace-nowrap"
        >
          <Share2 className="h-3.5 w-3.5" />
          Share Live GPS
        </button>
      </div>

      {/* Main Split: Real Leaflet Map + Hardware Guard Command Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <LiveSafetyMap />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-4">
          {/* Primary SOS Dispatch Card */}
          <div className="luxury-glass-crimson rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-white">Emergency Dispatch</h2>
              <ShieldAlert className="h-5 w-5 text-[#FF2A5F]" />
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Triggers live GPS logging, silent audio evidence capture, and instant contact alerts.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => triggerLoudSOS('Loud SOS', 'Manual Loud SOS triggered')}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#FF2A5F] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#FF2A5F]/25 transition hover:bg-[#ff4271] whitespace-nowrap"
              >
                <AlertOctagon className="h-4 w-4" />
                Loud SOS
              </button>
              <button
                type="button"
                onClick={triggerSilentSOS}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-4 py-3 text-sm font-semibold text-[#F6E299] transition hover:bg-[#D4AF37]/25 whitespace-nowrap"
              >
                <BellOff className="h-4 w-4" />
                Silent SOS
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAiDrawerOpen(true)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-4 py-2.5 text-xs font-medium text-[#00F5D4] transition hover:bg-[#00F5D4]/20"
            >
              <Sparkles className="h-4 w-4" />
              Ask Smart Safety Route Advisor
            </button>
          </div>

          {/* Active Ride / Cab Safety Tag */}
          <div className="luxury-glass-gold rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Car className="h-4 w-4 text-[#D4AF37]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Ride / Cab Safety Tag
                </h3>
              </div>
              {rideTag.trim() && (
                <button
                  type="button"
                  onClick={() => setRideTag('')}
                  className="text-[11px] font-medium text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-slate-300">
              Attached automatically to Loud SOS, Silent SOS, and live GPS shares.
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={rideTag}
                onChange={(e) => setRideTag(e.target.value)}
                placeholder="e.g., White Corolla · LEA-4821"
                className="h-9 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void shareLiveLocation()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 text-xs font-semibold text-[#07090E] transition hover:bg-[#e5c454] whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share Ride
              </button>
            </div>
          </div>

          {/* Hands-Free Voice SOS Guard */}
          <div className="luxury-glass rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Hands-Free Voice SOS Guard
                </h3>
                <p
                  className="mt-0.5 text-[11px] text-slate-400"
                  title="Local browser detection only — zero server audio upload"
                >
                  Local browser detection only — zero server audio upload
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVoiceGuardEnabled(!voiceGuardEnabled)}
                title="Local browser detection only — zero server audio upload"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  voiceGuardEnabled
                    ? 'border border-[#00F5D4]/50 bg-[#00F5D4]/20 text-[#00F5D4]'
                    : 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'
                }`}
              >
                {voiceGuardEnabled ? (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    {voiceGuardListening ? 'Listening' : 'Paused'}
                  </>
                ) : (
                  <>
                    <MicOff className="h-3.5 w-3.5" />
                    Enable
                  </>
                )}
              </button>
            </div>

            <p className="mt-2.5 text-xs text-slate-300">
              Detects <span className="text-[#00F5D4]">&ldquo;help help&rdquo;</span> or{' '}
              <span className="text-[#00F5D4]">&ldquo;help me help me&rdquo;</span> within 4 seconds.
            </p>
            {voiceGuardTranscript && (
              <p className="mt-1.5 truncate rounded-lg bg-black/40 px-2.5 py-1 text-[11px] text-slate-400">
                Heard: &ldquo;{voiceGuardTranscript}&rdquo;
              </p>
            )}
            {voiceGuardError && (
              <p className="mt-1.5 text-[11px] text-[#FF8CA8]">{voiceGuardError}</p>
            )}

            <button
              type="button"
              onClick={testVoiceSOS}
              className="mt-3 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#D4AF37]/45 hover:text-[#D4AF37]"
            >
              Test Voice SOS
            </button>
          </div>

          {/* Stealth Rec, Shake-to-SOS & Battery Alert Test */}
          <div className="luxury-glass rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Stealth Audio Evidence</span>
              <button
                type="button"
                onClick={() =>
                  isRecordingAudio
                    ? stopStealthRecording()
                    : void startStealthRecording('Manual Stealth Rec')
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  isRecordingAudio
                    ? 'bg-[#FF2A5F] text-white'
                    : 'border border-white/15 bg-white/5 text-slate-200 hover:border-[#00F5D4]/40 hover:text-[#00F5D4]'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                {isRecordingAudio ? `Stop Rec (${recordingSeconds}s)` : 'Stealth Rec'}
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs font-medium text-slate-300">Shake-to-SOS Sensor</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleShakeGuard()}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    shakeGuardEnabled
                      ? 'border border-[#00F5D4]/50 bg-[#00F5D4]/15 text-[#00F5D4]'
                      : 'border border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  {shakeGuardEnabled ? 'Armed' : 'Arm'}
                </button>
                <button
                  type="button"
                  onClick={simulateShakeSOS}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4AF37]/45 hover:text-[#D4AF37] whitespace-nowrap"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Simulate 3x Shake
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs font-medium text-slate-300">Low Battery Guard</span>
              <button
                type="button"
                onClick={() => triggerLowBatteryAlert(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-medium text-[#F6E299] transition hover:bg-[#D4AF37]/20 whitespace-nowrap"
              >
                <BatteryWarning className="h-3.5 w-3.5" />
                Test &lt;10% Battery Alert
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* My SOS History & Evidence Vault */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* SOS Audit History */}
        <section className="luxury-glass rounded-2xl p-5">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                My SOS History &amp; Evidence Vault
              </h2>
              <p className="text-xs text-slate-400">
                Every SOS trigger, low-battery alert, and check-in alert stored locally
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(sosHistory.length > 0 || evidenceList.length > 0) && (
                <button
                  type="button"
                  onClick={handleExportIncidentReport}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-3 py-1.5 text-xs font-medium text-[#00F5D4] transition hover:bg-[#00F5D4]/20 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export Report
                </button>
              )}
              {sosHistory.length > 0 && (
                <button
                  type="button"
                  onClick={clearSosHistory}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-[#FF2A5F]/50 hover:text-[#FF8CA8] whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Log
                </button>
              )}
            </div>
          </div>

          {sosHistory.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No SOS alerts logged yet. Your audit trail will appear here automatically.
            </div>
          ) : (
            <div className="mt-3 max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {sosHistory.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">{ev.triggerType}</span>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {new Date(ev.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      To: {ev.recipients}
                    </p>
                    {ev.note && <p className="mt-0.5 text-[11px] text-slate-500">{ev.note}</p>}
                  </div>

                  <a
                    href={ev.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-3 py-1.5 text-xs font-medium text-[#00F5D4] transition hover:bg-[#00F5D4]/20 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Google Maps GPS
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Evidence Vault */}
        <section className="luxury-glass rounded-2xl p-5">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Stealth Audio Evidence Vault
              </h2>
              <p className="text-xs text-slate-400">
                Silent recordings captured automatically on SOS or via Stealth Rec
              </p>
            </div>
            <Volume2 className="h-5 w-5 text-[#D4AF37]" />
          </div>

          {evidenceList.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No audio evidence recorded yet. Tap &ldquo;Stealth Rec&rdquo; to capture discreetly.
            </div>
          ) : (
            <div className="mt-3 max-h-80 space-y-3 overflow-y-auto pr-1">
              {evidenceList.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-white">{rec.triggerSource}</p>
                      <p className="font-mono-tabular text-[11px] text-slate-400">
                        {new Date(rec.createdAt).toLocaleString()} · {rec.durationSec}s
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={rec.dataUrl}
                        download={`saferoute-evidence-${rec.id}.${
                          rec.mimeType.includes('mp4') ? 'mp4' : 'webm'
                        }`}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:border-[#D4AF37]/45 hover:text-[#D4AF37]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleShareEvidence(rec)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-2.5 py-1.5 text-xs text-[#00F5D4] hover:bg-[#00F5D4]/20"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEvidence(rec.id)}
                        className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:text-[#FF8CA8]"
                        aria-label="Delete recording"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <audio controls src={rec.dataUrl} className="mt-2.5 h-9 w-full" />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
