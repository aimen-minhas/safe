import React, { useState } from 'react';
import {
  AlertOctagon,
  BatteryCharging,
  BatteryWarning,
  Bot,
  Calculator,
  Clock,
  Download,
  Home,
  Map as MapIcon,
  MessageCircle,
  Mic,
  MicOff,
  PhoneIncoming,
  PhoneCall,
  Radar,
  Radio,
  Send,
  Settings,
  Shield,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { EmergencyDispatchModal } from './components/EmergencyDispatchModal';
import { PageAiDrawer } from './components/PageAiDrawer';
import { StealthCalculator } from './components/StealthCalculator';
import {
  SafetyProvider,
  buildMapsUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  useSafety,
} from './context/SafetyContext';
import { Page1MapCommand } from './pages/Page1MapCommand';
import { Page2AiAssistant } from './pages/Page2AiAssistant';
import { Page3ThreatAnalyzer } from './pages/Page3ThreatAnalyzer';
import { Page4CheckInTimer } from './pages/Page4CheckInTimer';
import { Page5FakeCall } from './pages/Page5FakeCall';
import { Page6EmergencyDir } from './pages/Page6EmergencyDir';
import { Page7SettingsVault } from './pages/Page7SettingsVault';
import type { PageId } from './types/safety';

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 1, label: 'Live Map', icon: MapIcon },
  { id: 2, label: 'AI Assistant', icon: Bot },
  { id: 3, label: 'Threat Scan', icon: Radar },
  { id: 4, label: 'Check-In', icon: Clock },
  { id: 5, label: 'Fake Call', icon: PhoneIncoming },
  { id: 6, label: 'Emergency', icon: PhoneCall },
  { id: 7, label: 'Settings', icon: Settings },
];

const SafeRouteShell: React.FC = () => {
  const {
    currentPage,
    setCurrentPage,
    gpsStatus,
    isOnline,
    batteryLevel,
    batteryCharging,
    lowBatteryBanner,
    dismissLowBatteryBanner,
    arrivedSafeNotice,
    dismissArrivedSafeNotice,
    activeCoords,
    contacts,
    voiceGuardEnabled,
    setVoiceGuardEnabled,
    voiceGuardListening,
    lockCalculator,
    canInstallPwa,
    isPwaInstalled,
    isIosDevice,
    promptInstallPwa,
    triggerLoudSOS,
    isRecordingAudio,
    recordingSeconds,
    startStealthRecording,
    stopStealthRecording,
    setAiDrawerOpen,
    silentToast,
    checkIn,
  } = useSafety();

  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const handleInstallClick = async () => {
    if (canInstallPwa) {
      await promptInstallPwa();
    } else {
      setShowInstallGuide(true);
    }
  };

  const renderPage = () => {
    switch (currentPage) {
      case 1:
        return <Page1MapCommand />;
      case 2:
        return <Page2AiAssistant />;
      case 3:
        return <Page3ThreatAnalyzer />;
      case 4:
        return <Page4CheckInTimer />;
      case 5:
        return <Page5FakeCall />;
      case 6:
        return <Page6EmergencyDir />;
      case 7:
        return <Page7SettingsVault />;
      default:
        return <Page1MapCommand />;
    }
  };

  const mapsUrl = buildMapsUrl(activeCoords.lat, activeCoords.lng);
  const primaryContact = contacts[0];

  return (
    <div className="min-h-screen bg-[#07090E] text-[#F4F6FB] pb-24">
      {/* Persistent Top Status Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07090E]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setCurrentPage(1)}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#D4AF37]">
              <Shield className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-white">
              SafeRoute <span className="text-[#D4AF37]">3D</span>
            </span>
          </button>

          {/* Telemetry & Guard Badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* GPS Status */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium whitespace-nowrap ${
                gpsStatus === 'demo'
                  ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F6E299]'
                  : gpsStatus === 'locked'
                    ? 'border-[#00F5D4]/40 bg-[#00F5D4]/10 text-[#00F5D4]'
                    : 'border-white/15 bg-white/5 text-slate-300'
              }`}
            >
              {gpsStatus === 'demo'
                ? 'DEMO LOCATION'
                : gpsStatus === 'locked'
                  ? 'GPS Locked'
                  : 'Acquiring GPS'}
            </span>

            {/* Online / Offline Ready */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium whitespace-nowrap ${
                isOnline
                  ? 'border-[#00F5D4]/30 bg-[#00F5D4]/10 text-[#00F5D4]'
                  : 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F6E299]'
              }`}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline Ready'}
            </span>

            {/* Battery % */}
            <span
              className={`font-mono-tabular inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium whitespace-nowrap ${
                batteryLevel !== null && batteryLevel <= 10 && !batteryCharging
                  ? 'border-[#FF2A5F]/60 bg-[#FF2A5F]/20 text-[#FF8CA8]'
                  : 'border-white/15 bg-white/5 text-slate-200'
              }`}
            >
              {batteryCharging ? (
                <BatteryCharging className="h-3.5 w-3.5 text-[#00F5D4]" />
              ) : (
                <BatteryWarning className="h-3.5 w-3.5 text-[#D4AF37]" />
              )}
              {batteryLevel !== null ? `${batteryLevel}%` : 'Power OK'}
            </span>

            {/* Voice SOS Guard Pill */}
            <button
              type="button"
              onClick={() => setVoiceGuardEnabled(!voiceGuardEnabled)}
              title="Local browser detection only — zero server audio upload"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition whitespace-nowrap ${
                voiceGuardEnabled
                  ? 'border-[#00F5D4]/50 bg-[#00F5D4]/15 text-[#00F5D4]'
                  : 'border-white/15 bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              {voiceGuardEnabled ? (
                <Mic className="h-3 w-3" />
              ) : (
                <MicOff className="h-3 w-3" />
              )}
              {voiceGuardEnabled
                ? voiceGuardListening
                  ? 'Voice Guard On'
                  : 'Voice Guard Paused'
                : 'Voice Guard Off'}
            </button>

            {/* Active Check-In indicator if running */}
            {checkIn.active && (
              <button
                type="button"
                onClick={() => setCurrentPage(4)}
                className="font-mono-tabular inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-2.5 py-1 font-medium text-[#F6E299] whitespace-nowrap"
              >
                <Clock className="h-3 w-3" />
                {Math.floor(checkIn.remainingSeconds / 60)}:
                {String(checkIn.remainingSeconds % 60).padStart(2, '0')}
              </button>
            )}

            {/* Stealth Calculator Lock Button */}
            <button
              type="button"
              onClick={lockCalculator}
              title="Lock into Stealth Calculator Disguise"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
              aria-label="Stealth Calculator Lock"
            >
              <Calculator className="h-3.5 w-3.5" />
            </button>

            {/* PWA Install Button */}
            {!isPwaInstalled && (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1 font-medium text-[#F6E299] transition hover:bg-[#D4AF37]/25 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}
          </div>
        </div>

        {/* Strictly 7-Page Navigation Bar */}
        <nav className="border-t border-white/5 bg-[#07090E]/75">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentPage(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'border border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#F6E299]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Low Battery Auto-Alert (<10%) Champagne Gold Banner */}
      {lowBatteryBanner?.visible && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="luxury-glass-gold flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <BatteryWarning className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
              <div>
                <p className="text-sm font-semibold text-[#F6E299]">
                  Low Battery Auto-Alert (&lt;10%) Triggered
                </p>
                <p className="mt-0.5 text-xs text-slate-200">{lowBatteryBanner.message}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={
                  primaryContact
                    ? buildWhatsAppUrl(primaryContact.phone, lowBatteryBanner.message)
                    : `https://wa.me/?text=${encodeURIComponent(lowBatteryBanner.message)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00F5D4] px-3.5 py-2 text-xs font-semibold text-[#07090E]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Alert
              </a>
              <a
                href={buildSmsUrl(primaryContact?.phone || '', lowBatteryBanner.message)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/20 px-3.5 py-2 text-xs font-semibold text-[#F6E299]"
              >
                <Send className="h-3.5 w-3.5" />
                SMS Alert
              </a>
              <button
                type="button"
                onClick={dismissLowBatteryBanner}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
                aria-label="Dismiss battery alert"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Geo-Fenced Arrived Safe Banner */}
      {arrivedSafeNotice?.visible && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="luxury-glass-emerald flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <Home className="h-5 w-5 text-[#00F5D4]" />
              <div>
                <p className="text-sm font-semibold text-[#00F5D4]">
                  Arrived Safe at {arrivedSafeNotice.label} ({arrivedSafeNotice.distanceMeters}m)
                </p>
                <p className="text-xs text-slate-300">
                  Send an instant arrival confirmation to your trusted contacts.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={
                  primaryContact
                    ? buildWhatsAppUrl(
                        primaryContact.phone,
                        `I've arrived safely at ${arrivedSafeNotice.label}. Location: ${mapsUrl}`
                      )
                    : `https://wa.me/?text=${encodeURIComponent(
                        `I've arrived safely at ${arrivedSafeNotice.label}. Location: ${mapsUrl}`
                      )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-[#00F5D4] px-3.5 py-2 text-xs font-semibold text-[#07090E]"
              >
                I&apos;ve Arrived Safe
              </a>
              <button
                type="button"
                onClick={dismissArrivedSafeNotice}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {silentToast && (
        <div className="fixed left-1/2 top-28 z-40 -translate-x-1/2 rounded-full border border-[#00F5D4]/45 bg-[#090C14]/95 px-4 py-2 text-xs font-medium text-[#00F5D4] shadow-xl">
          {silentToast}
        </div>
      )}

      {/* Main Active Page Viewport */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{renderPage()}</main>

      <footer className="mx-auto max-w-7xl px-4 pb-6 pt-2 text-center sm:px-6">
        <p className="text-xs font-medium tracking-wide text-[#D4AF37]/85">
          Thanks for using SafeRoute3D
        </p>
      </footer>

      {/* Persistent Floating Action Dock (Quick-SOS + Stealth Audio Rec + Page AI Drawer) */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() =>
            isRecordingAudio
              ? stopStealthRecording()
              : void startStealthRecording('Quick Stealth Rec')
          }
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold shadow-xl transition whitespace-nowrap ${
            isRecordingAudio
              ? 'bg-[#FF2A5F] text-white'
              : 'border border-white/20 bg-[#0D111A]/95 text-slate-200 hover:border-[#00F5D4]/50 hover:text-[#00F5D4]'
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          {isRecordingAudio ? `Rec ${recordingSeconds}s` : 'Stealth Rec'}
        </button>

        <button
          type="button"
          onClick={() => setAiDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/50 bg-[#0D111A]/95 px-4 py-2.5 text-xs font-semibold text-[#F6E299] shadow-xl transition hover:bg-[#D4AF37]/20 whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
          AI Safety Help
        </button>

        <button
          type="button"
          onClick={() => triggerLoudSOS('Loud SOS', 'Floating Quick-SOS button')}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2A5F] px-4 py-2.5 text-xs font-bold text-white shadow-xl shadow-[#FF2A5F]/35 transition hover:bg-[#ff4271] whitespace-nowrap"
        >
          <AlertOctagon className="h-4 w-4" />
          Quick SOS
        </button>
      </div>

      {/* PWA Manual Install Instructions Fallback Modal */}
      {showInstallGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="luxury-glass-gold w-full max-w-sm rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Install SafeRoute 3D App
              </h3>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIosDevice ? (
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                1. Tap the <strong className="text-white">Share</strong> button in Safari&apos;s
                toolbar.
                <br />
                2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Open your browser menu (⋮) and choose{' '}
                <strong className="text-white">Install SafeRoute 3D</strong> or{' '}
                <strong className="text-white">Add to Home Screen</strong> for instant offline
                access.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#D4AF37] py-2.5 text-xs font-semibold text-[#07090E]"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Global Overlays */}
      <PageAiDrawer />
      <EmergencyDispatchModal />
      <StealthCalculator />
    </div>
  );
};

export default function App() {
  return (
    <SafetyProvider>
      <SafeRouteShell />
    </SafetyProvider>
  );
}
