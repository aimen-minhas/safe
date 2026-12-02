import type { TrustedContact } from '../types/safety';

let sirenCtx: AudioContext | null = null;
let sirenOsc: OscillatorNode | null = null;
let sirenGain: GainNode | null = null;
let sirenInterval: number | null = null;

export function startSiren(): void {
  stopSiren();
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sirenCtx = new AudioCtx();
    sirenOsc = sirenCtx.createOscillator();
    sirenGain = sirenCtx.createGain();
    sirenOsc.type = 'sawtooth';
    sirenOsc.frequency.setValueAtTime(720, sirenCtx.currentTime);
    sirenGain.gain.setValueAtTime(0.28, sirenCtx.currentTime);

    sirenOsc.connect(sirenGain);
    sirenGain.connect(sirenCtx.destination);
    sirenOsc.start();

    let high = true;
    sirenInterval = window.setInterval(() => {
      if (!sirenCtx || !sirenOsc) return;
      const targetFreq = high ? 1240 : 660;
      sirenOsc.frequency.exponentialRampToValueAtTime(targetFreq, sirenCtx.currentTime + 0.25);
      high = !high;
    }, 320);
  } catch {
    // AudioContext blocked or unsupported
  }
}

export function stopSiren(): void {
  if (sirenInterval !== null) {
    clearInterval(sirenInterval);
    sirenInterval = null;
  }
  try {
    sirenOsc?.stop();
    sirenOsc?.disconnect();
    sirenGain?.disconnect();
    if (sirenCtx && sirenCtx.state !== 'closed') {
      void sirenCtx.close();
    }
  } catch {
    // Ignore cleanup errors
  }
  sirenOsc = null;
  sirenGain = null;
  sirenCtx = null;
}

let ringtoneTimer: number | null = null;
let ringtoneCtx: AudioContext | null = null;

export function startRingtone(): void {
  stopRingtone();
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ringtoneCtx = new AudioCtx();

    const playPulse = () => {
      if (!ringtoneCtx) return;
      const now = ringtoneCtx.currentTime;
      const osc1 = ringtoneCtx.createOscillator();
      const osc2 = ringtoneCtx.createOscillator();
      const gain = ringtoneCtx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(554.37, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ringtoneCtx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.9);
      osc2.stop(now + 0.9);
    };

    playPulse();
    ringtoneTimer = window.setInterval(playPulse, 1750);
  } catch {
    // Ignore audio context block
  }
}

export function stopRingtone(): void {
  if (ringtoneTimer !== null) {
    clearInterval(ringtoneTimer);
    ringtoneTimer = null;
  }
  try {
    if (ringtoneCtx && ringtoneCtx.state !== 'closed') {
      void ringtoneCtx.close();
    }
  } catch {
    // Ignore
  }
  ringtoneCtx = null;
}

export function cleanPhoneForLinks(phone: string): string {
  return phone.replace(/[^\d+]/g, '').replace(/^\+/, '');
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const clean = cleanPhoneForLinks(phone);
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

export function buildSmsUrl(phone: string, text: string): string {
  const clean = phone.replace(/[^\d+]/g, '');
  return `sms:${clean}?body=${encodeURIComponent(text)}`;
}

export function buildMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function getDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatRecipientsLabel(contacts: TrustedContact[]): string {
  if (!contacts.length) return 'Emergency Dispatch (No Saved Contacts)';
  return contacts.map((c) => `${c.name} (${c.phone})`).join(', ');
}

export function detectSpeechLang(text: string): string {
  if (/[\u0600-\u06FF]/.test(text)) return 'ur-PK';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (/\b(hai|hain|mein|mera|meri|karo|bachao|kahan|nahi|acha|theek|kholo|bhejo|jaldi)\b/i.test(text)) {
    return 'ur-PK';
  }
  if (/\b(hola|ayuda|donde|seguro|gracias|emergencia)\b/i.test(text)) return 'es-ES';
  if (/\b(bonjour|aide|merci|urgence|route)\b/i.test(text)) return 'fr-FR';
  return 'en-US';
}

export function speakText(text: string, hintLang?: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/[*#_`]/g, '').trim();
    if (!cleaned) return;

    const utterance = new SpeechSynthesisUtterance(cleaned);
    const lang = hintLang || detectSpeechLang(cleaned);
    utterance.lang = lang;
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const matched =
      voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (matched) {
      utterance.voice = matched;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
