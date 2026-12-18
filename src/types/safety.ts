export type PageId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DemoCityId = 'live' | 'lahore' | 'karachi';

export interface Coordinates {
  lat: number;
  lng: number;
  accuracy?: number;
  timestamp?: number;
}

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

export type SOSTriggerType =
  | 'Loud SOS'
  | 'Silent SOS'
  | "Voice SOS ('Help Help')"
  | 'Shake-to-SOS'
  | "Dead-Man's Switch"
  | 'Low Battery Auto-Alert (<10%)'
  | 'Check-In Auto-Alert';

export interface SOSEvent {
  id: string;
  timestamp: string;
  triggerType: SOSTriggerType;
  recipients: string;
  lat: number;
  lng: number;
  mapsUrl: string;
  note?: string;
}

export interface EvidenceRecording {
  id: string;
  createdAt: string;
  durationSec: number;
  triggerSource: string;
  mimeType: string;
  dataUrl: string;
  lat: number;
  lng: number;
}

export interface SafetyZone {
  id: string;
  name: string;
  category: 'safe' | 'caution' | 'police' | 'hospital';
  lat: number;
  lng: number;
  radiusMeters: number;
  safetyScore: number;
  lighting: string;
  description: string;
  isCustom?: boolean;
}

export interface MedicalIdProfile {
  fullName: string;
  bloodType: string;
  allergies: string;
  emergencyNote: string;
}

export interface HomeGeoFence {
  lat: number;
  lng: number;
  radiusMeters: number;
  label: string;
  enabled: boolean;
}

export interface CheckInState {
  active: boolean;
  totalSeconds: number;
  remainingSeconds: number;
  destination: string;
  startedAt: number | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  imagePreview?: string;
  timestamp: string;
  spoken?: boolean;
  modelUsed?: string;
}

export type PageContextKey =
  | 'page-1-map'
  | 'page-2-assistant'
  | 'page-3-threats'
  | 'page-4-checkin'
  | 'page-5-fakecall'
  | 'page-6-directory'
  | 'page-7-settings';
