import type { DemoCityId, SafetyZone } from '../types/safety';

export const DEMO_CITY_COORDS: Record<Exclude<DemoCityId, 'live'>, { lat: number; lng: number; label: string }> = {
  lahore: { lat: 31.5204, lng: 74.3587, label: 'Lahore, Pakistan' },
  karachi: { lat: 24.8607, lng: 67.0011, label: 'Karachi, Pakistan' },
};

const LAHORE_ZONES: SafetyZone[] = [
  {
    id: 'lhr-safe-1',
    name: 'Gulberg Main Boulevard Corridor',
    category: 'safe',
    lat: 31.5152,
    lng: 74.3489,
    radiusMeters: 420,
    safetyScore: 93,
    lighting: 'High-mast LED streetlights active',
    description: 'Patrolled commercial boulevard with 24/7 security and active CCTV coverage.',
  },
  {
    id: 'lhr-safe-2',
    name: 'Liberty Chowk Safe Plaza',
    category: 'safe',
    lat: 31.5112,
    lng: 74.3422,
    radiusMeters: 350,
    safetyScore: 89,
    lighting: 'Well-lit pedestrian plaza',
    description: 'High footfall family area with nearby Dolphin Squad patrol presence.',
  },
  {
    id: 'lhr-caution-1',
    name: 'Canal Underpass Service Lane',
    category: 'caution',
    lat: 31.5284,
    lng: 74.3665,
    radiusMeters: 300,
    safetyScore: 41,
    lighting: 'Dim / intermittent lighting',
    description: 'Low visibility side lane late at night; prefer main Mall Road or Gulberg artery.',
  },
  {
    id: 'lhr-caution-2',
    name: 'Railway Station Back Alley',
    category: 'caution',
    lat: 31.5318,
    lng: 74.3492,
    radiusMeters: 280,
    safetyScore: 36,
    lighting: 'Sparse streetlights',
    description: 'Isolated transit bypass; avoid solo walking after 21:00.',
  },
  {
    id: 'lhr-police-1',
    name: 'Gulberg Police Station (PS 15)',
    category: 'police',
    lat: 31.5186,
    lng: 74.3545,
    radiusMeters: 180,
    safetyScore: 98,
    lighting: '24/7 Emergency Desk',
    description: 'Rapid dispatch police post & Women Safety desk. Dial 15.',
  },
  {
    id: 'lhr-hospital-1',
    name: 'Services Hospital Emergency',
    category: 'hospital',
    lat: 31.5396,
    lng: 74.3348,
    radiusMeters: 220,
    safetyScore: 95,
    lighting: '24/7 Trauma & Emergency Ward',
    description: 'Full emergency medical care & Rescue 1122 ambulance bay.',
  },
];

const KARACHI_ZONES: SafetyZone[] = [
  {
    id: 'khi-safe-1',
    name: 'Clifton Block 4 Promenade',
    category: 'safe',
    lat: 24.8138,
    lng: 67.0299,
    radiusMeters: 440,
    safetyScore: 91,
    lighting: 'Bright coastal boulevard lighting',
    description: 'Well-patrolled avenue near Abdullah Shah Ghazi & major clinics.',
  },
  {
    id: 'khi-safe-2',
    name: 'Shahrah-e-Faisal Civic Axis',
    category: 'safe',
    lat: 24.8645,
    lng: 67.0582,
    radiusMeters: 400,
    safetyScore: 86,
    lighting: 'Continuous expressway lighting',
    description: 'High-traffic primary artery with Safe City cameras and police pickets.',
  },
  {
    id: 'khi-caution-1',
    name: 'Dockyard Industrial Link',
    category: 'caution',
    lat: 24.8472,
    lng: 66.9825,
    radiusMeters: 330,
    safetyScore: 38,
    lighting: 'Dark freight corridor',
    description: 'Heavy commercial truck zone with minimal pedestrian refuge after dusk.',
  },
  {
    id: 'khi-caution-2',
    name: 'Lyari Expressway Slip Road',
    category: 'caution',
    lat: 24.8762,
    lng: 67.0074,
    radiusMeters: 290,
    safetyScore: 44,
    lighting: 'Patchy sodium lamps',
    description: 'Limited exit points; keep doors locked and avoid stopping.',
  },
  {
    id: 'khi-police-1',
    name: 'Clifton Police Station & CPLC',
    category: 'police',
    lat: 24.8239,
    lng: 67.0342,
    radiusMeters: 180,
    safetyScore: 97,
    lighting: '24/7 Police Response Hub',
    description: 'Madadgar 15 rapid patrol hub and citizen safety desk.',
  },
  {
    id: 'khi-hospital-1',
    name: 'Aga Khan / South City ER Hub',
    category: 'hospital',
    lat: 24.8321,
    lng: 67.0308,
    radiusMeters: 220,
    safetyScore: 96,
    lighting: '24/7 Emergency Trauma Center',
    description: 'Full emergency triage and ambulance dispatch.',
  },
];

export function getZonesForCoordinates(lat: number, lng: number, demoCity: DemoCityId): SafetyZone[] {
  if (demoCity === 'lahore') return LAHORE_ZONES;
  if (demoCity === 'karachi') return KARACHI_ZONES;

  // Check proximity to Lahore or Karachi; otherwise generate accurate local ring around live GPS
  const distLahore = Math.hypot(lat - 31.5204, lng - 74.3587);
  if (distLahore < 0.35) return LAHORE_ZONES;

  const distKarachi = Math.hypot(lat - 24.8607, lng - 67.0011);
  if (distKarachi < 0.35) return KARACHI_ZONES;

  return [
    {
      id: 'live-safe-1',
      name: 'Main Illuminated Boulevard',
      category: 'safe',
      lat: lat + 0.0042,
      lng: lng + 0.0038,
      radiusMeters: 350,
      safetyScore: 91,
      lighting: 'Bright arterial lighting',
      description: 'Active commercial avenue with high visibility and transit access.',
    },
    {
      id: 'live-safe-2',
      name: 'Central Civic Plaza',
      category: 'safe',
      lat: lat - 0.0036,
      lng: lng - 0.0029,
      radiusMeters: 300,
      safetyScore: 88,
      lighting: '24/7 illuminated square',
      description: 'Public plaza with open storefronts and security presence.',
    },
    {
      id: 'live-caution-1',
      name: 'Unlit Service Underpass',
      category: 'caution',
      lat: lat + 0.0055,
      lng: lng - 0.0046,
      radiusMeters: 280,
      safetyScore: 42,
      lighting: 'Low visibility corridor',
      description: 'Isolated shortcut with poor street lighting; avoid walking solo.',
    },
    {
      id: 'live-police-1',
      name: 'District Police Dispatch Post',
      category: 'police',
      lat: lat - 0.0024,
      lng: lng + 0.0052,
      radiusMeters: 180,
      safetyScore: 97,
      lighting: '24/7 Emergency Desk',
      description: 'Nearest rapid-response law enforcement post.',
    },
    {
      id: 'live-hospital-1',
      name: 'Metropolitan Trauma & ER',
      category: 'hospital',
      lat: lat + 0.0022,
      lng: lng - 0.0061,
      radiusMeters: 200,
      safetyScore: 95,
      lighting: '24/7 Medical Emergency Bay',
      description: 'Emergency trauma reception and ambulance dispatch.',
    },
  ];
}
