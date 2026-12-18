import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_CITY_COORDS, getZonesForCoordinates } from '../data/safetyZones';
import {
  buildMapsUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  formatRecipientsLabel,
  getDistanceMeters,
  startSiren,
  stopSiren,
} from '../lib/hardware';
import { syncSafetyBackupToSupabase } from '../lib/supabaseClient';
import type {
  CheckInState,
  Coordinates,
  DemoCityId,
  EvidenceRecording,
  HomeGeoFence,
  MedicalIdProfile,
  PageId,
  SOSEvent,
  SOSTriggerType,
  SafetyZone,
  TrustedContact,
} from '../types/safety';

const STORAGE_KEYS = {
  CONTACTS: 'saferoute_trusted_contacts',
  SOS_HISTORY: 'saferoute_sos_history',
  EVIDENCE: 'saferoute_evidence_vault',
  HOME_GEOFENCE: 'saferoute_home_geofence',
  LAST_GPS: 'saferoute_last_gps',
  STEALTH_ENABLED: 'saferoute_stealth_enabled',
  STEALTH_PIN: 'saferoute_stealth_pin',
  DEMO_CITY: 'saferoute_demo_city',
  RIDE_TAG: 'saferoute_ride_tag',
  CUSTOM_ZONES: 'saferoute_custom_zones',
  MEDICAL_ID: 'saferoute_medical_id',
} as const;

const DEFAULT_MEDICAL_ID: MedicalIdProfile = {
  fullName: '',
  bloodType: '',
  allergies: '',
  emergencyNote: '',
};

const DEFAULT_CONTACTS: TrustedContact[] = [
  { id: 'c1', name: 'Mom (Home)', phone: '+923001234567', relation: 'Mother' },
  { id: 'c2', name: 'Brother (Emergency)', phone: '+923217654321', relation: 'Brother' },
];

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function openExternalLinkSafely(url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SafetyContextValue {
  currentPage: PageId;
  setCurrentPage: (page: PageId) => void;
  // GPS & Demo Mode
  demoCity: DemoCityId;
  setDemoCity: (city: DemoCityId) => void;
  gpsStatus: 'locked' | 'demo' | 'acquiring';
  activeCoords: Coordinates;
  liveCoords: Coordinates | null;
  gpsError: string | null;
  zones: SafetyZone[];
  // Online & Battery
  isOnline: boolean;
  batteryLevel: number | null;
  batteryCharging: boolean;
  lowBatteryBanner: { visible: boolean; message: string; mapsUrl: string } | null;
  dismissLowBatteryBanner: () => void;
  triggerLowBatteryAlert: (isTest?: boolean) => void;
  // Contacts & Geo-fence
  contacts: TrustedContact[];
  addContact: (contact: Omit<TrustedContact, 'id'>) => void;
  removeContact: (id: string) => void;
  homeGeoFence: HomeGeoFence | null;
  setCurrentGpsAsHome: (radiusMeters?: number, label?: string) => void;
  clearHomeGeoFence: () => void;
  arrivedSafeNotice: { visible: boolean; distanceMeters: number; label: string } | null;
  dismissArrivedSafeNotice: () => void;
  // SOS & Dispatch
  sosHistory: SOSEvent[];
  clearSosHistory: () => void;
  dispatchModal: { open: boolean; event: SOSEvent | null; sirenActive: boolean };
  triggerLoudSOS: (triggerType?: SOSTriggerType, note?: string) => void;
  triggerSilentSOS: () => void;
  triggerCovertDuressSOS: () => void;
  cancelActiveAlert: () => void;
  silentToast: string | null;
  // Voice SOS Guard
  voiceGuardEnabled: boolean;
  setVoiceGuardEnabled: (enabled: boolean) => void;
  voiceGuardListening: boolean;
  voiceGuardTranscript: string;
  voiceGuardError: string | null;
  testVoiceSOS: () => void;
  isAiMicActive: boolean;
  setIsAiMicActive: (active: boolean) => void;
  // Shake-to-SOS
  shakeGuardEnabled: boolean;
  toggleShakeGuard: () => Promise<void>;
  simulateShakeSOS: () => void;
  // Stealth Audio Recorder & Evidence Vault
  isRecordingAudio: boolean;
  recordingSeconds: number;
  evidenceList: EvidenceRecording[];
  startStealthRecording: (source?: string) => Promise<void>;
  stopStealthRecording: () => void;
  deleteEvidence: (id: string) => void;
  // Stealth Calculator Disguise
  stealthEnabled: boolean;
  setStealthEnabled: (enabled: boolean) => void;
  stealthPin: string;
  setStealthPin: (pin: string) => void;
  isCalculatorLocked: boolean;
  lockCalculator: () => void;
  unlockCalculator: () => void;
  // Check-In Timer
  checkIn: CheckInState;
  startCheckIn: (minutes: number, destination: string) => void;
  extendCheckIn: (extraMinutes: number) => void;
  completeCheckInSafe: () => void;
  prefilledCheckIn: { destination: string; minutes: number } | null;
  launchCheckInToDestination: (destination: string, minutes?: number) => void;
  clearPrefilledCheckIn: () => void;
  // Ride / Trip Tag & Quick Location Share
  rideTag: string;
  setRideTag: (tag: string) => void;
  shareLiveLocation: (customLabel?: string) => Promise<void>;
  // Community Hazard & Safe Pins
  customZones: SafetyZone[];
  addCustomZone: (zone: Omit<SafetyZone, 'id' | 'isCustom'>) => void;
  removeCustomZone: (id: string) => void;
  // Emergency Medical ID
  medicalId: MedicalIdProfile;
  setMedicalId: (profile: MedicalIdProfile) => void;
  // AI Drawer
  aiDrawerOpen: boolean;
  setAiDrawerOpen: (open: boolean) => void;
  // Cloud sync
  syncStatusMessage: string | null;
  triggerCloudSync: () => Promise<void>;
  // PWA Install
  canInstallPwa: boolean;
  isPwaInstalled: boolean;
  isIosDevice: boolean;
  promptInstallPwa: () => Promise<boolean>;
}

const SafetyContext = createContext<SafetyContextValue | null>(null);

export const SafetyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPage, setCurrentPage] = useState<PageId>(1);
  const [demoCity, setDemoCityState] = useState<DemoCityId>(() =>
    safeLoad<DemoCityId>(STORAGE_KEYS.DEMO_CITY, 'live')
  );
  const [liveCoords, setLiveCoords] = useState<Coordinates | null>(() =>
    safeLoad<Coordinates | null>(STORAGE_KEYS.LAST_GPS, null)
  );
  const [gpsLockedOnce, setGpsLockedOnce] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [batteryCharging, setBatteryCharging] = useState<boolean>(false);
  const lowBatterySentRef = useRef(false);
  const [lowBatteryBanner, setLowBatteryBanner] = useState<{
    visible: boolean;
    message: string;
    mapsUrl: string;
  } | null>(null);

  const [contacts, setContacts] = useState<TrustedContact[]>(() =>
    safeLoad<TrustedContact[]>(STORAGE_KEYS.CONTACTS, DEFAULT_CONTACTS)
  );
  const [sosHistory, setSosHistory] = useState<SOSEvent[]>(() =>
    safeLoad<SOSEvent[]>(STORAGE_KEYS.SOS_HISTORY, [])
  );
  const [evidenceList, setEvidenceList] = useState<EvidenceRecording[]>(() =>
    safeLoad<EvidenceRecording[]>(STORAGE_KEYS.EVIDENCE, [])
  );
  const [homeGeoFence, setHomeGeoFence] = useState<HomeGeoFence | null>(() =>
    safeLoad<HomeGeoFence | null>(STORAGE_KEYS.HOME_GEOFENCE, null)
  );
  const [arrivedSafeNotice, setArrivedSafeNotice] = useState<{
    visible: boolean;
    distanceMeters: number;
    label: string;
  } | null>(null);
  const wasOutsideHomeRef = useRef(false);

  const [stealthEnabled, setStealthEnabledState] = useState<boolean>(() =>
    safeLoad<boolean>(STORAGE_KEYS.STEALTH_ENABLED, true)
  );
  const [stealthPin, setStealthPinState] = useState<string>(() =>
    safeLoad<string>(STORAGE_KEYS.STEALTH_PIN, '2580')
  );
  const [isCalculatorLocked, setIsCalculatorLocked] = useState(false);

  const [dispatchModal, setDispatchModal] = useState<{
    open: boolean;
    event: SOSEvent | null;
    sirenActive: boolean;
  }>({ open: false, event: null, sirenActive: false });
  const [silentToast, setSilentToast] = useState<string | null>(null);

  const [voiceGuardEnabled, setVoiceGuardEnabled] = useState(false);
  const [voiceGuardListening, setVoiceGuardListening] = useState(false);
  const [voiceGuardTranscript, setVoiceGuardTranscript] = useState('');
  const [voiceGuardError, setVoiceGuardError] = useState<string | null>(null);
  const [isAiMicActive, setIsAiMicActive] = useState(false);

  const [shakeGuardEnabled, setShakeGuardEnabled] = useState(false);
  const shakeTimestampsRef = useRef<number[]>([]);

  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingStartRef = useRef<number>(0);
  const recordingSourceRef = useRef<string>('Manual Stealth Rec');

  const [checkIn, setCheckIn] = useState<CheckInState>({
    active: false,
    totalSeconds: 1800,
    remainingSeconds: 1800,
    destination: 'Home',
    startedAt: null,
  });
  const [prefilledCheckIn, setPrefilledCheckIn] = useState<{
    destination: string;
    minutes: number;
  } | null>(null);
  const [rideTag, setRideTagState] = useState<string>(() =>
    safeLoad<string>(STORAGE_KEYS.RIDE_TAG, '')
  );
  const [customZones, setCustomZones] = useState<SafetyZone[]>(() =>
    safeLoad<SafetyZone[]>(STORAGE_KEYS.CUSTOM_ZONES, [])
  );
  const [medicalId, setMedicalIdState] = useState<MedicalIdProfile>(() =>
    safeLoad<MedicalIdProfile>(STORAGE_KEYS.MEDICAL_ID, DEFAULT_MEDICAL_ID)
  );

  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);

  // PWA Install Prompt
  const [deferredPrompt, setDeferredPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);
  const [isIosDevice, setIsIosDevice] = useState(false);

  // Persist localStorage state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
    } catch {
      // Ignore quota
    }
  }, [contacts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SOS_HISTORY, JSON.stringify(sosHistory));
    } catch {
      // Ignore quota
    }
  }, [sosHistory]);

  useEffect(() => {
    try {
      // Cap persisted audio evidence around ~2MB so contacts & SOS history never lose localStorage space
      const bounded: EvidenceRecording[] = [];
      let totalChars = 0;
      for (const item of evidenceList.slice(0, 10)) {
        const size = item.dataUrl.length;
        if (totalChars + size > 2_200_000) break;
        bounded.push(item);
        totalChars += size;
      }
      localStorage.setItem(STORAGE_KEYS.EVIDENCE, JSON.stringify(bounded));
    } catch {
      // Ignore quota if large recordings exceed storage
    }
  }, [evidenceList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HOME_GEOFENCE, JSON.stringify(homeGeoFence));
    } catch {
      // Ignore
    }
  }, [homeGeoFence]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.STEALTH_ENABLED, JSON.stringify(stealthEnabled));
    } catch {
      // Ignore
    }
  }, [stealthEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.STEALTH_PIN, JSON.stringify(stealthPin));
    } catch {
      // Ignore
    }
  }, [stealthPin]);

  const setRideTag = useCallback((tag: string) => {
    setRideTagState(tag);
    try {
      localStorage.setItem(STORAGE_KEYS.RIDE_TAG, JSON.stringify(tag));
    } catch {
      // Ignore
    }
  }, []);

  const addCustomZone = useCallback((zone: Omit<SafetyZone, 'id' | 'isCustom'>) => {
    const nextZone: SafetyZone = {
      ...zone,
      id: 'cz_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      isCustom: true,
    };
    setCustomZones((prev) => {
      const updated = [nextZone, ...prev].slice(0, 50);
      try {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_ZONES, JSON.stringify(updated));
      } catch {
        // Ignore
      }
      return updated;
    });
    setSilentToast(`Pinned "${nextZone.name}" on SafeRoute Map.`);
    window.setTimeout(() => setSilentToast(null), 3500);
  }, []);

  const removeCustomZone = useCallback((id: string) => {
    setCustomZones((prev) => {
      const updated = prev.filter((z) => z.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_ZONES, JSON.stringify(updated));
      } catch {
        // Ignore
      }
      return updated;
    });
  }, []);

  const setMedicalId = useCallback((profile: MedicalIdProfile) => {
    setMedicalIdState(profile);
    try {
      localStorage.setItem(STORAGE_KEYS.MEDICAL_ID, JSON.stringify(profile));
    } catch {
      // Ignore
    }
    setSilentToast('Emergency Medical ID saved locally.');
    window.setTimeout(() => setSilentToast(null), 3200);
  }, []);

  const setDemoCity = useCallback((city: DemoCityId) => {
    setDemoCityState(city);
    try {
      localStorage.setItem(STORAGE_KEYS.DEMO_CITY, JSON.stringify(city));
    } catch {
      // Ignore
    }
  }, []);

  const activeCoords = useMemo<Coordinates>(() => {
    if (demoCity !== 'live') {
      const c = DEMO_CITY_COORDS[demoCity];
      return { lat: c.lat, lng: c.lng, accuracy: 12 };
    }
    if (liveCoords) return liveCoords;
    return { lat: DEMO_CITY_COORDS.lahore.lat, lng: DEMO_CITY_COORDS.lahore.lng };
  }, [demoCity, liveCoords]);

  const gpsStatus = useMemo<'locked' | 'demo' | 'acquiring'>(() => {
    if (demoCity !== 'live') return 'demo';
    if (gpsLockedOnce || liveCoords) return 'locked';
    return 'acquiring';
  }, [demoCity, gpsLockedOnce, liveCoords]);

  const zones = useMemo(
    () => [...customZones, ...getZonesForCoordinates(activeCoords.lat, activeCoords.lng, demoCity)],
    [activeCoords.lat, activeCoords.lng, customZones, demoCity]
  );

  // Geolocation watcher
  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation unavailable on this device.');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next: Coordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          timestamp: pos.timestamp,
        };
        setLiveCoords(next);
        setGpsLockedOnce(true);
        setGpsError(null);
        try {
          localStorage.setItem(STORAGE_KEYS.LAST_GPS, JSON.stringify(next));
        } catch {
          // Ignore
        }
      },
      (err) => {
        setGpsError(err.message);
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 12000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Online / Offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // PWA Install listeners
  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsPwaInstalled(isStandalone);
    setIsIosDevice(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    const onInstalled = () => {
      setIsPwaInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstallPwa = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setIsPwaInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const appendSosEvent = useCallback(
    (triggerType: SOSTriggerType, note?: string): SOSEvent => {
      const mapsUrl = buildMapsUrl(activeCoords.lat, activeCoords.lng);
      const event: SOSEvent = {
        id: 'sos_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        triggerType,
        recipients: formatRecipientsLabel(contacts),
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        mapsUrl,
        note,
      };
      setSosHistory((prev) => [event, ...prev].slice(0, 100));
      return event;
    },
    [activeCoords.lat, activeCoords.lng, contacts]
  );

  // Stealth Audio Evidence Recorder
  const stopStealthRecording = useCallback(() => {
    if (recordingTimerRef.current !== null) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setIsRecordingAudio(false);
  }, []);

  const startStealthRecording = useCallback(
    async (source = 'Manual Stealth Rec') => {
      if (isRecordingAudio) return;
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setSilentToast('Audio recorder not supported in this browser.');
        window.setTimeout(() => setSilentToast(null), 4000);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        recordingChunksRef.current = [];
        recordingSourceRef.current = source;
        recordingStartRef.current = Date.now();

        const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordingChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          const mimeType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(recordingChunksRef.current, { type: mimeType });
          const durationSec = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000));

          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = String(reader.result || '');
            if (dataUrl) {
              const rec: EvidenceRecording = {
                id: 'ev_' + Date.now(),
                createdAt: new Date().toISOString(),
                durationSec,
                triggerSource: recordingSourceRef.current,
                mimeType,
                dataUrl,
                lat: activeCoords.lat,
                lng: activeCoords.lng,
              };
              setEvidenceList((prev) => [rec, ...prev]);
            }
          };
          reader.readAsDataURL(blob);

          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          mediaRecorderRef.current = null;
        };

        mediaRecorderRef.current = recorder;
        recorder.start(1000);
        setIsRecordingAudio(true);
        setRecordingSeconds(0);

        recordingTimerRef.current = window.setInterval(() => {
          setRecordingSeconds((s) => s + 1);
        }, 1000);
      } catch {
        setSilentToast('Microphone permission required for Stealth Audio Evidence.');
        window.setTimeout(() => setSilentToast(null), 4000);
      }
    },
    [activeCoords.lat, activeCoords.lng, isRecordingAudio]
  );

  const deleteEvidence = useCallback((id: string) => {
    setEvidenceList((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Low Battery Alert
  const triggerLowBatteryAlert = useCallback(
    (isTest = false) => {
      const mapsUrl = buildMapsUrl(activeCoords.lat, activeCoords.lng);
      const message = `My phone battery is critically low (<10%) and may shut down soon. Here is my last known location: ${mapsUrl}`;
      appendSosEvent(
        'Low Battery Auto-Alert (<10%)',
        isTest ? 'Simulated <10% battery test' : `Real battery at ${batteryLevel ?? 10}%`
      );
      setLowBatteryBanner({
        visible: true,
        message,
        mapsUrl,
      });
    },
    [activeCoords.lat, activeCoords.lng, appendSosEvent, batteryLevel]
  );

  const dismissLowBatteryBanner = useCallback(() => {
    setLowBatteryBanner(null);
  }, []);

  // Battery Monitor
  useEffect(() => {
    const nav = navigator as unknown as { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav.getBattery !== 'function') return;

    let batteryObj: BatteryManagerLike | null = null;
    const syncBattery = () => {
      if (!batteryObj) return;
      const pct = Math.round(batteryObj.level * 100);
      setBatteryLevel(pct);
      setBatteryCharging(batteryObj.charging);
      if (pct <= 10 && !batteryObj.charging && !lowBatterySentRef.current) {
        lowBatterySentRef.current = true;
        triggerLowBatteryAlert(false);
      } else if (pct > 15 || batteryObj.charging) {
        lowBatterySentRef.current = false;
      }
    };

    nav
      .getBattery()
      .then((bat) => {
        batteryObj = bat;
        syncBattery();
        bat.addEventListener('levelchange', syncBattery);
        bat.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => {
        // Unsupported
      });

    return () => {
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', syncBattery);
        batteryObj.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, [triggerLowBatteryAlert]);

  // Loud SOS & Silent SOS
  const triggerLoudSOS = useCallback(
    (triggerType: SOSTriggerType = 'Loud SOS', note?: string) => {
      startSiren();
      void startStealthRecording(triggerType);
      const rideSuffix = rideTag.trim() ? `Ride: ${rideTag.trim()}` : '';
      const combinedNote = [note, rideSuffix].filter(Boolean).join(' · ') || undefined;
      const ev = appendSosEvent(triggerType, combinedNote);
      setDispatchModal({ open: true, event: ev, sirenActive: true });
    },
    [appendSosEvent, rideTag, startStealthRecording]
  );

  const triggerSilentSOS = useCallback(() => {
    void startStealthRecording('Silent SOS');
    const rideSuffix = rideTag.trim() ? ` · Ride: ${rideTag.trim()}` : '';
    const ev = appendSosEvent('Silent SOS', `Discreet emergency dispatch${rideSuffix}`);
    const msg = `EMERGENCY (Silent SOS): I need immediate help.${
      rideTag.trim() ? ` Ride Info: ${rideTag.trim()}.` : ''
    } My live location: ${ev.mapsUrl}`;
    const primaryPhone = contacts[0]?.phone || '';
    if (primaryPhone) {
      openExternalLinkSafely(buildWhatsAppUrl(primaryPhone, msg));
    } else {
      openExternalLinkSafely(`https://wa.me/?text=${encodeURIComponent(msg)}`);
    }
    setSilentToast('Silent SOS logged & WhatsApp dispatch opened.');
    window.setTimeout(() => setSilentToast(null), 4500);
  }, [appendSosEvent, contacts, rideTag, startStealthRecording]);

  const triggerCovertDuressSOS = useCallback(() => {
    void startStealthRecording('Duress Calculator PIN');
    const rideSuffix = rideTag.trim() ? ` · Ride: ${rideTag.trim()}` : '';
    const ev = appendSosEvent('Silent SOS', `Covert Duress PIN (9111=)${rideSuffix}`);
    const medParts = [
      medicalId.bloodType ? `Blood: ${medicalId.bloodType}` : '',
      medicalId.allergies.trim() ? `Allergies: ${medicalId.allergies.trim()}` : '',
    ].filter(Boolean);
    const msg = `EMERGENCY (Duress SOS): I need immediate help.${
      rideTag.trim() ? ` Ride Info: ${rideTag.trim()}.` : ''
    }${medParts.length ? ` Medical ID (${medParts.join(' · ')}).` : ''} Location: ${ev.mapsUrl}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(msg).catch(() => {});
    }
  }, [appendSosEvent, medicalId.allergies, medicalId.bloodType, rideTag, startStealthRecording]);

  const cancelActiveAlert = useCallback(() => {
    stopSiren();
    setDispatchModal({ open: false, event: null, sirenActive: false });
  }, []);

  // Voice SOS Guard (continuous SpeechRecognition paused automatically if AI mic active)
  useEffect(() => {
    if (!voiceGuardEnabled || isAiMicActive) {
      setVoiceGuardListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SR) {
      setVoiceGuardError('Browser SpeechRecognition unavailable. Use Test Voice SOS button.');
      setVoiceGuardListening(false);
      return;
    }

    setVoiceGuardError(null);
    let stoppedByCleanup = false;
    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    let lastSingleWordAt = 0;
    let cooldownUntil = 0;

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        combined += ' ' + event.results[i][0].transcript;
      }
      const normalized = combined.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!normalized) return;
      setVoiceGuardTranscript(normalized.slice(-60));

      const now = Date.now();
      if (now < cooldownUntil) return;

      const directMatch =
        /\bhelp\s+help\b/.test(normalized) ||
        /\bbachao\s+bachao\b/.test(normalized) ||
        /\bhelp\s+me\s+help\s+me\b/.test(normalized);

      let repeatedSingle = false;
      const singleMatches = normalized.match(/\b(help|bachao)\b/g);
      if (singleMatches && singleMatches.length >= 2) {
        repeatedSingle = true;
      } else if (singleMatches && singleMatches.length === 1) {
        if (now - lastSingleWordAt <= 4000 && now - lastSingleWordAt > 350) {
          repeatedSingle = true;
        }
        lastSingleWordAt = now;
      }

      if (directMatch || repeatedSingle) {
        cooldownUntil = now + 8000;
        lastSingleWordAt = 0;
        triggerLoudSOS("Voice SOS ('Help Help')", `Detected voice phrase: "${normalized}"`);
      }
    };

    recognition.onerror = (ev) => {
      if (ev.error === 'not-allowed') {
        setVoiceGuardError('Microphone permission denied.');
        setVoiceGuardEnabled(false);
      }
    };

    recognition.onend = () => {
      if (!stoppedByCleanup && voiceGuardEnabled && !isAiMicActive) {
        try {
          recognition.start();
        } catch {
          // Ignore rapid restart
        }
      } else {
        setVoiceGuardListening(false);
      }
    };

    try {
      recognition.start();
      setVoiceGuardListening(true);
    } catch {
      setVoiceGuardListening(false);
    }

    return () => {
      stoppedByCleanup = true;
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
      setVoiceGuardListening(false);
    };
  }, [voiceGuardEnabled, isAiMicActive, triggerLoudSOS]);

  const testVoiceSOS = useCallback(() => {
    setVoiceGuardTranscript('help help');
    triggerLoudSOS("Voice SOS ('Help Help')", 'Simulated Voice SOS test phrase');
  }, [triggerLoudSOS]);

  // Shake-to-SOS Guard
  useEffect(() => {
    if (!shakeGuardEnabled) return;

    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc) return;
      const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      if (mag > 22) {
        const now = Date.now();
        const recent = shakeTimestampsRef.current.filter((t) => now - t < 2500);
        const last = recent[recent.length - 1] || 0;
        if (now - last > 320) {
          recent.push(now);
          shakeTimestampsRef.current = recent;
          if (recent.length >= 3) {
            shakeTimestampsRef.current = [];
            triggerLoudSOS('Shake-to-SOS', '3 rapid device shakes detected');
          }
        }
      }
    };

    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [shakeGuardEnabled, triggerLoudSOS]);

  const toggleShakeGuard = useCallback(async () => {
    if (shakeGuardEnabled) {
      setShakeGuardEnabled(false);
      return;
    }
    const DM = DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DM?.requestPermission === 'function') {
      try {
        const perm = await DM.requestPermission();
        if (perm !== 'granted') {
          setSilentToast('Motion sensor permission denied.');
          window.setTimeout(() => setSilentToast(null), 3500);
          return;
        }
      } catch {
        // Continue
      }
    }
    setShakeGuardEnabled(true);
  }, [shakeGuardEnabled]);

  const simulateShakeSOS = useCallback(() => {
    triggerLoudSOS('Shake-to-SOS', 'Simulated 3x rapid shake test');
  }, [triggerLoudSOS]);

  // Geo-Fenced Arrived Safe monitoring
  const setCurrentGpsAsHome = useCallback(
    (radiusMeters = 150, label = 'Home Safe Zone') => {
      const next: HomeGeoFence = {
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        radiusMeters,
        label,
        enabled: true,
      };
      setHomeGeoFence(next);
      wasOutsideHomeRef.current = false;
      setSilentToast(`${label} saved at ${activeCoords.lat.toFixed(4)}, ${activeCoords.lng.toFixed(4)}`);
      window.setTimeout(() => setSilentToast(null), 4000);
    },
    [activeCoords.lat, activeCoords.lng]
  );

  const clearHomeGeoFence = useCallback(() => {
    setHomeGeoFence(null);
    setArrivedSafeNotice(null);
  }, []);

  const dismissArrivedSafeNotice = useCallback(() => {
    setArrivedSafeNotice(null);
  }, []);

  useEffect(() => {
    if (!homeGeoFence || !homeGeoFence.enabled) return;
    const dist = Math.round(
      getDistanceMeters(activeCoords.lat, activeCoords.lng, homeGeoFence.lat, homeGeoFence.lng)
    );
    if (dist > homeGeoFence.radiusMeters) {
      wasOutsideHomeRef.current = true;
    } else if (wasOutsideHomeRef.current && dist <= homeGeoFence.radiusMeters) {
      wasOutsideHomeRef.current = false;
      setArrivedSafeNotice({
        visible: true,
        distanceMeters: dist,
        label: homeGeoFence.label,
      });
    }
  }, [activeCoords.lat, activeCoords.lng, homeGeoFence]);

  const checkInExpiredRef = useRef(false);

  // Check-In Timer countdown
  useEffect(() => {
    if (!checkIn.active) {
      checkInExpiredRef.current = false;
      return;
    }
    const id = window.setInterval(() => {
      setCheckIn((prev) => {
        if (!prev.active) return prev;
        if (prev.remainingSeconds <= 1) {
          return { ...prev, remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [checkIn.active]);

  // Fire Check-In Auto-Alert outside React state updater
  useEffect(() => {
    if (checkIn.active && checkIn.remainingSeconds === 0 && !checkInExpiredRef.current) {
      checkInExpiredRef.current = true;
      const dest = checkIn.destination;
      setCheckIn((prev) => ({ ...prev, active: false }));
      triggerLoudSOS('Check-In Auto-Alert', `Safe Check-In timer expired for ${dest}`);
    }
  }, [checkIn.active, checkIn.remainingSeconds, checkIn.destination, triggerLoudSOS]);

  const startCheckIn = useCallback((minutes: number, destination: string) => {
    const secs = Math.max(60, Math.round(minutes * 60));
    setCheckIn({
      active: true,
      totalSeconds: secs,
      remainingSeconds: secs,
      destination: destination.trim() || 'Home',
      startedAt: Date.now(),
    });
  }, []);

  const extendCheckIn = useCallback((extraMinutes: number) => {
    setCheckIn((prev) => ({
      ...prev,
      totalSeconds: prev.totalSeconds + extraMinutes * 60,
      remainingSeconds: prev.remainingSeconds + extraMinutes * 60,
    }));
  }, []);

  const completeCheckInSafe = useCallback(() => {
    setCheckIn((prev) => ({ ...prev, active: false, remainingSeconds: 0 }));
    setSilentToast('Check-In completed safely.');
    window.setTimeout(() => setSilentToast(null), 3500);
  }, []);

  // Contacts CRUD
  const addContact = useCallback((contact: Omit<TrustedContact, 'id'>) => {
    setContacts((prev) => [
      ...prev,
      {
        ...contact,
        id: 'ct_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      },
    ]);
  }, []);

  const removeContact = useCallback((id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearSosHistory = useCallback(() => {
    setSosHistory([]);
  }, []);

  // Stealth Calculator
  const setStealthEnabled = useCallback((enabled: boolean) => {
    setStealthEnabledState(enabled);
  }, []);

  const setStealthPin = useCallback((pin: string) => {
    const digits = pin.replace(/\D/g, '').slice(0, 4).padEnd(4, '0');
    setStealthPinState(digits);
    setSilentToast(`Stealth Calculator PIN updated to ${digits}`);
    window.setTimeout(() => setSilentToast(null), 3000);
  }, []);

  const lockCalculator = useCallback(() => {
    setIsCalculatorLocked(true);
  }, []);

  const unlockCalculator = useCallback(() => {
    setIsCalculatorLocked(false);
  }, []);

  const launchCheckInToDestination = useCallback((destination: string, minutes = 20) => {
    const cleanDest = destination.trim() || 'Destination';
    const clampedMinutes = Math.max(5, Math.min(180, Math.round(minutes)));
    setPrefilledCheckIn({ destination: cleanDest, minutes: clampedMinutes });
    setCurrentPage(4);
  }, []);

  const clearPrefilledCheckIn = useCallback(() => {
    setPrefilledCheckIn(null);
  }, []);

  const shareLiveLocation = useCallback(
    async (customLabel?: string) => {
      const mapsUrl = buildMapsUrl(activeCoords.lat, activeCoords.lng);
      const rideLine = rideTag.trim() ? ` Ride Info: ${rideTag.trim()}.` : '';
      const destLine = customLabel ? ` Heading to: ${customLabel}.` : '';
      const text = `SafeRoute 3D Live Location:${destLine}${rideLine} Track me here: ${mapsUrl}`;

      if (navigator.share) {
        try {
          await navigator.share({
            title: 'SafeRoute 3D Live GPS',
            text,
            url: mapsUrl,
          });
          return;
        } catch {
          // Fallback to clipboard + toast
        }
      }

      try {
        await navigator.clipboard.writeText(text);
        setSilentToast('Live GPS link copied to clipboard.');
        window.setTimeout(() => setSilentToast(null), 3500);
      } catch {
        const primaryPhone = contacts[0]?.phone || '';
        openExternalLinkSafely(
          primaryPhone
            ? buildWhatsAppUrl(primaryPhone, text)
            : `https://wa.me/?text=${encodeURIComponent(text)}`
        );
      }
    },
    [activeCoords.lat, activeCoords.lng, contacts, rideTag]
  );

  const triggerCloudSync = useCallback(async () => {
    const res = await syncSafetyBackupToSupabase({
      contacts,
      sosHistory,
      homeGeoFence,
    });
    setSyncStatusMessage(res.message);
    window.setTimeout(() => setSyncStatusMessage(null), 5000);
  }, [contacts, sosHistory, homeGeoFence]);

  const value: SafetyContextValue = {
    currentPage,
    setCurrentPage,
    demoCity,
    setDemoCity,
    gpsStatus,
    activeCoords,
    liveCoords,
    gpsError,
    zones,
    isOnline,
    batteryLevel,
    batteryCharging,
    lowBatteryBanner,
    dismissLowBatteryBanner,
    triggerLowBatteryAlert,
    contacts,
    addContact,
    removeContact,
    homeGeoFence,
    setCurrentGpsAsHome,
    clearHomeGeoFence,
    arrivedSafeNotice,
    dismissArrivedSafeNotice,
    sosHistory,
    clearSosHistory,
    dispatchModal,
    triggerLoudSOS,
    triggerSilentSOS,
    triggerCovertDuressSOS,
    cancelActiveAlert,
    silentToast,
    voiceGuardEnabled,
    setVoiceGuardEnabled,
    voiceGuardListening,
    voiceGuardTranscript,
    voiceGuardError,
    testVoiceSOS,
    isAiMicActive,
    setIsAiMicActive,
    shakeGuardEnabled,
    toggleShakeGuard,
    simulateShakeSOS,
    isRecordingAudio,
    recordingSeconds,
    evidenceList,
    startStealthRecording,
    stopStealthRecording,
    deleteEvidence,
    stealthEnabled,
    setStealthEnabled,
    stealthPin,
    setStealthPin,
    isCalculatorLocked,
    lockCalculator,
    unlockCalculator,
    checkIn,
    startCheckIn,
    extendCheckIn,
    completeCheckInSafe,
    prefilledCheckIn,
    launchCheckInToDestination,
    clearPrefilledCheckIn,
    rideTag,
    setRideTag,
    shareLiveLocation,
    customZones,
    addCustomZone,
    removeCustomZone,
    medicalId,
    setMedicalId,
    aiDrawerOpen,
    setAiDrawerOpen,
    syncStatusMessage,
    triggerCloudSync,
    canInstallPwa: Boolean(deferredPrompt),
    isPwaInstalled,
    isIosDevice,
    promptInstallPwa,
  };

  return <SafetyContext.Provider value={value}>{children}</SafetyContext.Provider>;
};

export function useSafety(): SafetyContextValue {
  const ctx = useContext(SafetyContext);
  if (!ctx) throw new Error('useSafety must be used inside SafetyProvider');
  return ctx;
}

export { buildMapsUrl, buildSmsUrl, buildWhatsAppUrl };
