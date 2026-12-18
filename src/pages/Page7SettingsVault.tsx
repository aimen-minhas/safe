import React, { useState } from 'react';
import {
  BatteryWarning,
  Calculator,
  Cloud,
  Download,
  Home,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { buildWhatsAppUrl, useSafety } from '../context/SafetyContext';
import { isSupabaseConfigured } from '../lib/supabaseClient';

export const Page7SettingsVault: React.FC = () => {
  const {
    contacts,
    addContact,
    removeContact,
    homeGeoFence,
    setCurrentGpsAsHome,
    clearHomeGeoFence,
    activeCoords,
    stealthEnabled,
    setStealthEnabled,
    stealthPin,
    setStealthPin,
    lockCalculator,
    triggerLowBatteryAlert,
    syncStatusMessage,
    triggerCloudSync,
    setAiDrawerOpen,
    medicalId,
    customZones,
    sosHistory,
    rideTag,
  } = useSafety();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('Family');
  const [homeLabel, setHomeLabel] = useState(homeGeoFence?.label || 'Home Safe Zone');
  const [homeRadius, setHomeRadius] = useState(homeGeoFence?.radiusMeters || 150);
  const [pinDraft, setPinDraft] = useState(stealthPin);

  const handleExportVaultBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'SafeRoute 3D',
      contacts,
      medicalId,
      homeGeoFence,
      customZones,
      rideTag,
      sosHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saferoute-vault-backup-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    addContact({
      name: name.trim(),
      phone: phone.trim(),
      relation: relation.trim() || 'Family',
    });
    setName('');
    setPhone('');
  };

  return (
    <div className="space-y-6">
      <div className="luxury-glass flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-[#D4AF37]">Security Vault &amp; Personalization</p>
          <h1 className="font-display mt-1 text-2xl font-semibold text-white">
            Trusted Contacts, Geo-Fence &amp; Stealth Settings
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Works immediately with local browser persistence; optionally syncs with your Supabase project when configured.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAiDrawerOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-4 py-2.5 text-xs font-semibold text-[#00F5D4] hover:bg-[#00F5D4]/20 whitespace-nowrap shrink-0"
        >
          <Sparkles className="h-4 w-4" />
          Open Setup Assistant
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Trusted Contacts */}
        <section className="luxury-glass rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-lg font-semibold text-white">Trusted Contacts</h2>
            <UserPlus className="h-5 w-5 text-[#00F5D4]" />
          </div>

          <form onSubmit={handleAddContact} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contact name"
              className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+923001234567"
              className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="Relation"
                className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#00F5D4] px-3.5 text-[#07090E] hover:bg-[#3afae0]"
                aria-label="Add trusted contact"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="mt-4 space-y-2.5">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{c.name}</p>
                  <p className="font-mono-tabular text-xs text-slate-400">
                    {c.phone} · {c.relation}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={buildWhatsAppUrl(c.phone, 'SafeRoute 3D trusted contact test check-in.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-[#00F5D4]/30 px-2.5 py-1 text-xs text-[#00F5D4] hover:bg-[#00F5D4]/15"
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => removeContact(c.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-[#FF8CA8]"
                    aria-label={`Remove ${c.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Stealth Calculator, Geo-Fenced Home & Battery Guard */}
        <div className="space-y-6 lg:col-span-6">
          {/* Geo-Fenced Arrived Safe */}
          <section className="luxury-glass-emerald rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-white">
                Geo-Fenced Arrived Safe
              </h2>
              <Home className="h-5 w-5 text-[#00F5D4]" />
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Automatically alerts you with a 1-tap arrival message when you re-enter your Home perimeter.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={homeLabel}
                onChange={(e) => setHomeLabel(e.target.value)}
                placeholder="Home label"
                className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white focus:border-[#00F5D4] focus:outline-none"
              />
              <select
                value={homeRadius}
                onChange={(e) => setHomeRadius(Number(e.target.value))}
                className="h-10 rounded-xl border border-white/15 bg-[#0D111A] px-3 text-sm text-white focus:border-[#00F5D4] focus:outline-none"
              >
                <option value={100}>100m Radius</option>
                <option value={150}>150m Radius</option>
                <option value={300}>300m Radius</option>
              </select>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setCurrentGpsAsHome(homeRadius, homeLabel)}
                className="rounded-xl bg-[#00F5D4] px-4 py-2.5 text-xs font-semibold text-[#07090E] transition hover:bg-[#3afae0]"
              >
                Set Current GPS as Home
              </button>
              {homeGeoFence && (
                <button
                  type="button"
                  onClick={clearHomeGeoFence}
                  className="rounded-xl border border-white/15 px-3.5 py-2.5 text-xs text-slate-300 hover:text-[#FF8CA8]"
                >
                  Clear Home
                </button>
              )}
            </div>

            <p className="font-mono-tabular mt-3 text-xs text-slate-400">
              {homeGeoFence
                ? `Saved: ${homeGeoFence.lat.toFixed(5)}, ${homeGeoFence.lng.toFixed(5)} (${homeGeoFence.radiusMeters}m)`
                : `Active GPS ready: ${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(5)}`}
            </p>
          </section>

          {/* Stealth Calculator Disguise */}
          <section className="luxury-glass-gold rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-[#D4AF37]" />
                <h2 className="font-display text-lg font-semibold text-white">
                  Stealth Calculator Disguise
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStealthEnabled(!stealthEnabled)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  stealthEnabled
                    ? 'bg-[#D4AF37] text-[#07090E]'
                    : 'border border-white/20 text-slate-300'
                }`}
              >
                {stealthEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <p className="mt-1.5 text-xs text-slate-300">
              Disguises SafeRoute 3D as a working dark-mode calculator. Enter your 4-digit Secret PIN and press{' '}
              <span className="font-mono-tabular font-semibold text-[#D4AF37]">=</span> to unlock, or enter{' '}
              <span className="font-mono-tabular font-semibold text-[#FF8CA8]">9111=</span> as a silent Duress PIN to start covert audio capture and log Silent SOS without unlocking.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPinDraft(val);
                  if (val.length === 4) setStealthPin(val);
                }}
                className="font-mono-tabular h-10 w-28 rounded-xl border border-[#D4AF37]/40 bg-black/50 px-3 text-center text-base font-semibold tracking-widest text-[#F6E299] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const normalized = (pinDraft || '2580').replace(/\D/g, '').slice(0, 4).padEnd(4, '0');
                  setPinDraft(normalized);
                  setStealthPin(normalized);
                }}
                className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3.5 py-2.5 text-xs font-medium text-[#F6E299] hover:bg-[#D4AF37]/25"
              >
                Save 4-Digit PIN (Current: {stealthPin})
              </button>
              <button
                type="button"
                onClick={lockCalculator}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#07090E] hover:bg-[#e5c24f]"
              >
                <Lock className="h-3.5 w-3.5" />
                Lock Now
              </button>
            </div>
          </section>

          {/* Battery Alert Test & Supabase Cloud Sync */}
          <section className="luxury-glass rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Low Battery Auto-Alert (&lt;10%)
                </h3>
                <p className="text-xs text-slate-400">
                  Simulate the &lt;10% battery emergency alert banner and WhatsApp/SMS links
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerLowBatteryAlert(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2 text-xs font-semibold text-[#F6E299] hover:bg-[#D4AF37]/20"
              >
                <BatteryWarning className="h-4 w-4" />
                Test &lt;10% Battery Alert
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Optional Supabase Cloud Sync
                </h3>
                <p className="text-xs text-slate-400">
                  {isSupabaseConfigured
                    ? 'Supabase configured — ready to sync encrypted backup.'
                    : 'Running cleanly on localStorage. Configure VITE_SUPABASE_URL to enable cloud sync.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportVaultBackup}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-2 text-xs font-medium text-[#F6E299] hover:bg-[#D4AF37]/20"
                >
                  <Download className="h-4 w-4" />
                  Export Vault JSON
                </button>
                <button
                  type="button"
                  onClick={() => void triggerCloudSync()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 hover:border-[#00F5D4]/40 hover:text-[#00F5D4]"
                >
                  <Cloud className="h-4 w-4" />
                  Sync Backup
                </button>
              </div>
            </div>
            {syncStatusMessage && (
              <p className="text-xs text-[#00F5D4]">{syncStatusMessage}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
