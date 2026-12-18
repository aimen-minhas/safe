import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Building2,
  Clock,
  Crosshair,
  Flag,
  GraduationCap,
  HeartPulse,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { getDistanceMeters } from '../lib/hardware';

interface SearchPlaceResult {
  id: string;
  name: string;
  displayName: string;
  category: string;
  lat: number;
  lng: number;
  boundingBox?: [number, number, number, number];
}

interface ActiveRouteInfo {
  placeId: string;
  placeName: string;
  coords: Array<[number, number]>;
  distanceMeters: number;
  walkMinutes: number;
  driveMinutes: number;
  cautionCount: number;
  cautionNames: string[];
  isDirectFallback: boolean;
}

function formatCategoryLabel(rawClass?: string, rawType?: string): string {
  const value = (rawType || rawClass || 'place').replace(/_/g, ' ');
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDistanceLabel(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}

export const LiveSafetyMap: React.FC = () => {
  const {
    activeCoords,
    zones,
    customZones,
    addCustomZone,
    removeCustomZone,
    gpsStatus,
    demoCity,
    homeGeoFence,
    launchCheckInToDestination,
  } = useSafety();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const searchLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchPlaceResult[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<SearchPlaceResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeRoute, setActiveRoute] = useState<ActiveRouteInfo | null>(null);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [pinComposerOpen, setPinComposerOpen] = useState(false);
  const [pinCategory, setPinCategory] = useState<'caution' | 'safe' | 'police'>('caution');
  const [pinTitle, setPinTitle] = useState('');
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number } | null>(null);
  const pinComposerOpenRef = useRef(false);
  const skipNextAutocompleteRef = useRef(false);

  useEffect(() => {
    pinComposerOpenRef.current = pinComposerOpen;
  }, [pinComposerOpen]);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapInstanceRef.current) return;

    const map = L.map(el, {
      center: [activeCoords.lat, activeCoords.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: 'leaflet-dark-tiles',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    const searchGroup = L.layerGroup().addTo(map);
    const routeGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;
    searchLayerGroupRef.current = searchGroup;
    routeLayerGroupRef.current = routeGroup;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (pinComposerOpenRef.current) {
        setPinCoords({ lat: ev.latlng.lat, lng: ev.latlng.lng });
      }
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      searchLayerGroupRef.current = null;
      routeLayerGroupRef.current = null;
    };
  }, []);

  const lastCenteredKeyRef = useRef<string>('');

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const centerKey = `${demoCity}:${gpsStatus === 'locked' ? 'locked' : 'wait'}`;
    if (lastCenteredKeyRef.current !== centerKey) {
      lastCenteredKeyRef.current = centerKey;
      map.setView([activeCoords.lat, activeCoords.lng], 14, { animate: true });
    }

    // User Live / Demo GPS pulsing dot
    const userIcon = L.divIcon({
      className: 'saferoute-user-pin',
      html: `
        <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
          <span class="gps-live-ring" style="position:absolute;inset:0;border-radius:9999px;background:${
            demoCity === 'live' ? 'rgba(0,245,212,0.45)' : 'rgba(212,175,55,0.45)'
          };"></span>
          <span style="width:14px;height:14px;border-radius:9999px;background:${
            demoCity === 'live' ? '#00F5D4' : '#D4AF37'
          };border:2.5px solid #07090E;box-shadow:0 0 14px ${
            demoCity === 'live' ? '#00F5D4' : '#D4AF37'
          };"></span>
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    L.marker([activeCoords.lat, activeCoords.lng], { icon: userIcon })
      .bindPopup(
        `<div style="font-size:12px;">
          <strong style="color:#D4AF37;">${
            gpsStatus === 'demo' ? 'DEMO LOCATION' : 'Your Live GPS'
          }</strong><br/>
          <span>${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(5)}</span>
        </div>`
      )
      .addTo(group);

    // Home Geo-Fence circle
    if (homeGeoFence && homeGeoFence.enabled) {
      L.circle([homeGeoFence.lat, homeGeoFence.lng], {
        radius: homeGeoFence.radiusMeters,
        color: '#D4AF37',
        fillColor: '#D4AF37',
        fillOpacity: 0.12,
        weight: 2,
        dashArray: '6 4',
      })
        .bindPopup(
          `<div style="font-size:12px;">
            <strong style="color:#D4AF37;">${homeGeoFence.label}</strong><br/>
            Geo-fence radius: ${homeGeoFence.radiusMeters}m
          </div>`
        )
        .addTo(group);
    }

    // Safety Zones, Caution Zones, Police, Hospitals
    zones.forEach((zone) => {
      if (zone.category === 'safe' || zone.category === 'caution') {
        const isSafe = zone.category === 'safe';
        const color = isSafe ? '#00F5D4' : '#FF2A5F';
        L.circle([zone.lat, zone.lng], {
          radius: zone.radiusMeters,
          color,
          fillColor: color,
          fillOpacity: isSafe ? 0.14 : 0.16,
          weight: 1.5,
        })
          .bindPopup(
            `<div style="font-size:12px;max-width:210px;">
              <strong style="color:${color};">${zone.name}</strong><br/>
              <span>Safety Score: <b>${zone.safetyScore}/100</b></span><br/>
              <span style="opacity:0.8;">${zone.lighting}</span><br/>
              <p style="margin-top:4px;opacity:0.85;">${zone.description}</p>
            </div>`
          )
          .addTo(group);
      } else {
        const isPolice = zone.category === 'police';
        const badgeColor = isPolice ? '#D4AF37' : '#00F5D4';
        const label = isPolice ? 'P' : '+';
        const icon = L.divIcon({
          className: 'saferoute-poi-pin',
          html: `<div style="width:26px;height:26px;border-radius:8px;background:#07090E;border:2px solid ${badgeColor};color:${badgeColor};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;box-shadow:0 4px 12px rgba(0,0,0,0.6);">${label}</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });

        L.marker([zone.lat, zone.lng], { icon })
          .bindPopup(
            `<div style="font-size:12px;max-width:210px;">
              <strong style="color:${badgeColor};">${zone.name}</strong><br/>
              <span>${zone.lighting}</span><br/>
              <p style="margin-top:4px;opacity:0.85;">${zone.description}</p>
            </div>`
          )
          .addTo(group);
      }
    });
  }, [activeCoords.lat, activeCoords.lng, zones, demoCity, gpsStatus, homeGeoFence]);

  // Render searched place pins
  useEffect(() => {
    const searchGroup = searchLayerGroupRef.current;
    if (!searchGroup) return;

    searchGroup.clearLayers();

    const pinsToRender =
      searchResults.length > 0 ? searchResults : selectedPlace ? [selectedPlace] : [];

    pinsToRender.forEach((place) => {
      const isSelected = selectedPlace?.id === place.id;
      const pinColor = isSelected ? '#D4AF37' : '#00F5D4';
      const size = isSelected ? 30 : 22;

      const icon = L.divIcon({
        className: 'saferoute-search-pin',
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:#07090E;border:2.5px solid ${pinColor};color:${pinColor};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${
          isSelected ? 13 : 11
        }px;box-shadow:0 0 14px ${pinColor}66;">★</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const mapsLink = `https://www.google.com/maps?q=${place.lat},${place.lng}`;
      const distText = formatDistanceLabel(
        getDistanceMeters(activeCoords.lat, activeCoords.lng, place.lat, place.lng)
      );

      const marker = L.marker([place.lat, place.lng], { icon }).bindPopup(
        `<div style="font-size:12px;max-width:230px;">
          <strong style="color:${pinColor};">${place.name}</strong><br/>
          <span style="opacity:0.8;">${place.category} · ${distText}</span><br/>
          <p style="margin-top:4px;opacity:0.85;">${place.displayName}</p>
          <a href="${mapsLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#00F5D4;text-decoration:underline;">Open in Google Maps</a>
        </div>`
      );

      marker.addTo(searchGroup);
      if (isSelected) {
        marker.openPopup();
      }
    });
  }, [searchResults, selectedPlace, activeCoords.lat, activeCoords.lng]);

  // Render active route polyline on map
  useEffect(() => {
    const routeGroup = routeLayerGroupRef.current;
    if (!routeGroup) return;

    routeGroup.clearLayers();
    if (!activeRoute || activeRoute.coords.length < 2) return;

    const lineColor = activeRoute.cautionCount > 0 ? '#D4AF37' : '#00F5D4';
    L.polyline(activeRoute.coords, {
      color: lineColor,
      weight: 4.5,
      opacity: 0.9,
      dashArray: activeRoute.isDirectFallback ? '8 6' : undefined,
    }).addTo(routeGroup);
  }, [activeRoute]);

  const computeRouteToPlace = async (place: SearchPlaceResult) => {
    setRoutingLoading(true);
    const cautionZones = zones.filter((z) => z.category === 'caution');

    const scanCautions = (pts: Array<[number, number]>) => {
      const hitNames = new Set<string>();
      const step = Math.max(1, Math.floor(pts.length / 40));
      for (let i = 0; i < pts.length; i += step) {
        const [plat, plng] = pts[i];
        for (const cz of cautionZones) {
          if (getDistanceMeters(plat, plng, cz.lat, cz.lng) <= cz.radiusMeters + 120) {
            hitNames.add(cz.name);
          }
        }
      }
      return Array.from(hitNames);
    };

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${activeCoords.lng},${activeCoords.lat};${place.lng},${place.lat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          routes?: Array<{
            distance: number;
            duration: number;
            geometry?: { coordinates: Array<[number, number]> };
          }>;
        };
        const route = data.routes?.[0];
        if (route?.geometry?.coordinates?.length) {
          const latLngs: Array<[number, number]> = route.geometry.coordinates.map(
            ([lng, lat]) => [lat, lng]
          );
          const distMeters = Math.round(route.distance);
          const driveMinutes = Math.max(1, Math.round(route.duration / 60));
          const walkMinutes = Math.max(1, Math.round(distMeters / 78));
          const cautionNames = scanCautions(latLngs);

          setActiveRoute({
            placeId: place.id,
            placeName: place.name,
            coords: latLngs,
            distanceMeters: distMeters,
            walkMinutes,
            driveMinutes,
            cautionCount: cautionNames.length,
            cautionNames,
            isDirectFallback: false,
          });
          mapInstanceRef.current?.fitBounds(L.latLngBounds(latLngs), {
            padding: [40, 40],
            maxZoom: 16,
            animate: true,
          });
          return;
        }
      }
    } catch {
      // Fallback to direct geodesic path below
    } finally {
      setRoutingLoading(false);
    }

    const directCoords: Array<[number, number]> = [
      [activeCoords.lat, activeCoords.lng],
      [place.lat, place.lng],
    ];
    const distMeters = Math.round(
      getDistanceMeters(activeCoords.lat, activeCoords.lng, place.lat, place.lng)
    );
    const cautionNames = scanCautions(directCoords);
    setActiveRoute({
      placeId: place.id,
      placeName: place.name,
      coords: directCoords,
      distanceMeters: distMeters,
      walkMinutes: Math.max(1, Math.round(distMeters / 78)),
      driveMinutes: Math.max(1, Math.round(distMeters / 550)),
      cautionCount: cautionNames.length,
      cautionNames,
      isDirectFallback: true,
    });
    mapInstanceRef.current?.fitBounds(L.latLngBounds(directCoords), {
      padding: [40, 40],
      maxZoom: 16,
      animate: true,
    });
  };

  const focusPlaceOnMap = (place: SearchPlaceResult) => {
    setSelectedPlace(place);
    setDropdownOpen(false);
    if (activeRoute && activeRoute.placeId !== place.id) {
      setActiveRoute(null);
    }
    const map = mapInstanceRef.current;
    if (!map) return;

    if (place.boundingBox) {
      const [south, north, west, east] = place.boundingBox;
      const latSpan = Math.abs(north - south);
      const lngSpan = Math.abs(east - west);
      if (!Number.isNaN(south) && (latSpan > 0.015 || lngSpan > 0.015)) {
        map.fitBounds(
          [
            [south, west],
            [north, east],
          ],
          { padding: [30, 30], maxZoom: 15, animate: true }
        );
        return;
      }
    }

    map.setView([place.lat, place.lng], 15, { animate: true });
  };

  const fetchPlaces = async (
    trimmed: string,
    biasNearCurrentMap: boolean,
    signal?: AbortSignal
  ): Promise<SearchPlaceResult[]> => {
    const params = new URLSearchParams({
      format: 'jsonv2',
      q: trimmed,
      limit: '8',
      addressdetails: '1',
    });

    if (biasNearCurrentMap && mapInstanceRef.current) {
      const bounds = mapInstanceRef.current.getBounds();
      params.set(
        'viewbox',
        `${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()},${bounds.getSouth()}`
      );
      params.set('bounded', '0');
    }

    let mapped: SearchPlaceResult[] = [];

    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        headers: { Accept: 'application/json' },
        signal,
      }
    );

    if (nomRes.ok) {
      const nomData = (await nomRes.json()) as Array<{
        place_id: number;
        display_name: string;
        name?: string;
        class?: string;
        type?: string;
        lat: string;
        lon: string;
        boundingbox?: [string, string, string, string];
      }>;

      mapped = nomData.map((item) => ({
        id: String(item.place_id),
        name: item.name || item.display_name.split(',')[0].trim(),
        displayName: item.display_name,
        category: formatCategoryLabel(item.class, item.type),
        lat: Number(item.lat),
        lng: Number(item.lon),
        boundingBox: item.boundingbox
          ? [
              Number(item.boundingbox[0]),
              Number(item.boundingbox[1]),
              Number(item.boundingbox[2]),
              Number(item.boundingbox[3]),
            ]
          : undefined,
      }));
    }

    if (mapped.length === 0) {
      const photonUrl = new URL('https://photon.komoot.io/api/');
      photonUrl.searchParams.set('q', trimmed);
      photonUrl.searchParams.set('limit', '8');
      if (biasNearCurrentMap) {
        const center = mapInstanceRef.current?.getCenter();
        photonUrl.searchParams.set('lat', String(center?.lat ?? activeCoords.lat));
        photonUrl.searchParams.set('lon', String(center?.lng ?? activeCoords.lng));
      }

      const phoRes = await fetch(photonUrl.toString(), {
        headers: { Accept: 'application/json' },
        signal,
      });
      if (phoRes.ok) {
        const phoData = (await phoRes.json()) as {
          features?: Array<{
            geometry: { coordinates: [number, number] };
            properties: {
              osm_id?: number;
              name?: string;
              city?: string;
              state?: string;
              country?: string;
              osm_value?: string;
              osm_key?: string;
            };
          }>;
        };
        mapped = (phoData.features || []).map((f, idx) => {
          const p = f.properties;
          const title = p.name || p.city || p.country || trimmed;
          const parts = [p.name, p.city, p.state, p.country].filter(Boolean);
          return {
            id: `ph_${p.osm_id || idx}_${f.geometry.coordinates[0]}`,
            name: title,
            displayName: parts.join(', ') || title,
            category: formatCategoryLabel(p.osm_key, p.osm_value),
            lng: f.geometry.coordinates[0],
            lat: f.geometry.coordinates[1],
          };
        });
      }
    }

    return mapped;
  };

  // Live debounced autocomplete suggestions as user types
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (skipNextAutocompleteRef.current) {
      skipNextAutocompleteRef.current = false;
      return;
    }
    if (trimmed.length < 3) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setSearching(true);
        setSearchError(null);
        const mapped = await fetchPlaces(trimmed, false, controller.signal);
        setSearchResults(mapped);
        if (mapped.length > 0) {
          setDropdownOpen(true);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          // Silent on live typing; explicit submit shows any error
        }
      } finally {
        setSearching(false);
      }
    }, 450);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const runPlaceSearch = async (rawQuery: string, biasNearCurrentMap = false) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    setSearching(true);
    setSearchError(null);
    setDropdownOpen(true);

    try {
      const mapped = await fetchPlaces(trimmed, biasNearCurrentMap);
      setSearchResults(mapped);
      if (mapped.length === 0) {
        setSearchError(`No locations found for "${trimmed}". Try adding a city or country name.`);
      } else {
        focusPlaceOnMap(mapped[0]);
      }
    } catch {
      setSearchError('Unable to reach map search service. Check your connection and try again.');
    } finally {
      setSearching(false);
    }
  };

  const handleQuickFind = (label: string, queryTerm: string) => {
    skipNextAutocompleteRef.current = true;
    setSearchQuery(label);
    void runPlaceSearch(queryTerm, true);
  };

  const clearSearch = () => {
    skipNextAutocompleteRef.current = true;
    setSearchQuery('');
    setSearchResults([]);
    setSelectedPlace(null);
    setActiveRoute(null);
    setSearchError(null);
    setDropdownOpen(false);
  };

  const handleRecenter = () => {
    mapInstanceRef.current?.setView([activeCoords.lat, activeCoords.lng], 15, { animate: true });
  };

  return (
    <div className="luxury-glass relative overflow-hidden rounded-2xl">
      {/* Global Map Place Search Bar */}
      <div className="relative z-20 border-b border-white/10 bg-[#090C14]/85 px-4 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runPlaceSearch(searchQuery, false);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative flex-1 min-w-[210px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                if (searchResults.length > 0) setDropdownOpen(true);
              }}
              placeholder="Search any country, city, village, school, hospital..."
              className="h-10 w-full rounded-xl border border-white/15 bg-white/5 pl-9 pr-8 text-xs text-white placeholder-slate-400 focus:border-[#D4AF37] focus:outline-none sm:text-sm"
            />
            {(searchQuery || selectedPlace) && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear map search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={searching || !searchQuery.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#07090E] transition hover:bg-[#e5c24f] disabled:opacity-45 whitespace-nowrap"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Find on Map
          </button>
        </form>

        {/* Quick Nearby Category Buttons */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-400">Quick Find Nearby:</span>
          <button
            type="button"
            onClick={() => handleQuickFind('Hospital near me', 'hospital')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#00F5D4]/30 bg-[#00F5D4]/10 px-2.5 py-1 text-[11px] font-medium text-[#00F5D4] transition hover:bg-[#00F5D4]/20"
          >
            <HeartPulse className="h-3 w-3" />
            Hospitals
          </button>
          <button
            type="button"
            onClick={() => handleQuickFind('School near me', 'school')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-medium text-[#F6E299] transition hover:bg-[#D4AF37]/20"
          >
            <GraduationCap className="h-3 w-3" />
            Schools
          </button>
          <button
            type="button"
            onClick={() => handleQuickFind('Police Station near me', 'police station')}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-[#D4AF37]/40 hover:text-[#D4AF37]"
          >
            <Building2 className="h-3 w-3" />
            Police
          </button>
        </div>

        {searchError && (
          <p className="mt-2 text-xs text-[#FF8CA8]">{searchError}</p>
        )}

        {/* Search Results List */}
        {dropdownOpen && searchResults.length > 0 && (
          <div className="mt-2.5 max-h-56 overflow-y-auto rounded-xl border border-[#D4AF37]/30 bg-[#07090E]/95 p-1.5 shadow-2xl">
            <div className="flex items-center justify-between px-2.5 py-1 text-[11px] text-slate-400">
              <span>{searchResults.length} matching places found — tap any to jump on map</span>
              <button
                type="button"
                onClick={() => setDropdownOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                Hide
              </button>
            </div>
            {searchResults.map((place) => {
              const dist = formatDistanceLabel(
                getDistanceMeters(activeCoords.lat, activeCoords.lng, place.lat, place.lng)
              );
              const isSelected = selectedPlace?.id === place.id;
              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => focusPlaceOnMap(place)}
                  className={`flex w-full items-start justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition ${
                    isSelected ? 'bg-[#D4AF37]/20 text-white' : 'hover:bg-white/5 text-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                      <span className="truncate text-xs font-semibold text-white">{place.name}</span>
                      <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-[#00F5D4]">
                        {place.category}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate pl-5 text-[11px] text-slate-400">
                      {place.displayName}
                    </p>
                  </div>
                  <span className="font-mono-tabular shrink-0 text-[11px] text-slate-400">
                    {dist}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Legend & Center GPS Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#00F5D4]" />
            Safe Well-Lit Zone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-[#FF2A5F]" />
            Caution Zone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-[#D4AF37]" />
            Police Station
          </span>
          <span className="inline-flex items-center gap-1.5">
            <HeartPulse className="h-3.5 w-3.5 text-[#00F5D4]" />
            Hospital ER
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedPlace && !dropdownOpen && searchResults.length > 1 && (
            <button
              type="button"
              onClick={() => setDropdownOpen(true)}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4AF37]/40 hover:text-[#D4AF37]"
            >
              Results ({searchResults.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPinComposerOpen((prev) => !prev);
              if (!pinComposerOpen) {
                setPinCoords(
                  selectedPlace
                    ? { lat: selectedPlace.lat, lng: selectedPlace.lng }
                    : { lat: activeCoords.lat, lng: activeCoords.lng }
                );
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
              pinComposerOpen
                ? 'border-[#FF2A5F]/55 bg-[#FF2A5F]/20 text-[#FF8CA8]'
                : 'border-white/15 bg-white/5 text-slate-200 hover:border-[#D4AF37]/40 hover:text-[#D4AF37]'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            {pinComposerOpen ? 'Close Pin Tool' : 'Report Hazard / Safe Pin'}
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-medium text-[#D4AF37] transition hover:bg-[#D4AF37]/20 whitespace-nowrap shrink-0"
          >
            <Crosshair className="h-3.5 w-3.5" />
            Center GPS
          </button>
        </div>
      </div>

      {/* Crowd-Sourced Hazard / Safe Haven Pin Composer */}
      {pinComposerOpen && (
        <div className="border-b border-white/10 bg-[#090C14]/95 px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-white">
              Community Safety Pin{' '}
              <span className="font-normal text-slate-400">
                (tap anywhere on the map to move target coordinates)
              </span>
            </p>
            <span className="font-mono-tabular text-[11px] text-[#00F5D4]">
              {(pinCoords?.lat ?? activeCoords.lat).toFixed(5)},{' '}
              {(pinCoords?.lng ?? activeCoords.lng).toFixed(5)}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const target = pinCoords ?? { lat: activeCoords.lat, lng: activeCoords.lng };
              const defaultName =
                pinCategory === 'caution'
                  ? 'Reported Unlit Hazard'
                  : pinCategory === 'safe'
                    ? 'Verified 24/7 Safe Haven'
                    : 'Active Police / Guard Post';
              addCustomZone({
                name: pinTitle.trim() || defaultName,
                category: pinCategory,
                lat: target.lat,
                lng: target.lng,
                radiusMeters: pinCategory === 'police' ? 120 : 220,
                safetyScore: pinCategory === 'caution' ? 28 : pinCategory === 'safe' ? 92 : 95,
                lighting:
                  pinCategory === 'caution'
                    ? 'Community Caution Alert'
                    : pinCategory === 'safe'
                      ? 'Well-Lit Safe Refuge'
                      : 'Active Security Presence',
                description:
                  pinCategory === 'caution'
                    ? 'Community-flagged caution area — scanned automatically during route planning.'
                    : 'Community-verified safe refuge or security patrol.',
              });
              setPinTitle('');
              setPinComposerOpen(false);
            }}
            className="mt-2.5 flex flex-wrap items-center gap-2"
          >
            <div className="flex items-center gap-1 rounded-xl bg-black/50 p-1">
              <button
                type="button"
                onClick={() => setPinCategory('caution')}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition whitespace-nowrap ${
                  pinCategory === 'caution'
                    ? 'bg-[#FF2A5F] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Hazard / Unlit
              </button>
              <button
                type="button"
                onClick={() => setPinCategory('safe')}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition whitespace-nowrap ${
                  pinCategory === 'safe'
                    ? 'bg-[#00F5D4] text-[#07090E]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                24/7 Safe Spot
              </button>
              <button
                type="button"
                onClick={() => setPinCategory('police')}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition whitespace-nowrap ${
                  pinCategory === 'police'
                    ? 'bg-[#D4AF37] text-[#07090E]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Guard / Patrol
              </button>
            </div>

            <input
              type="text"
              value={pinTitle}
              onChange={(e) => setPinTitle(e.target.value)}
              placeholder="e.g., Broken streetlights or Open 24/7 pharmacy..."
              className="h-9 min-w-[200px] flex-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />

            <button
              type="submit"
              className="h-9 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#07090E] transition hover:bg-[#e5c24f] whitespace-nowrap"
            >
              Pin on Map
            </button>
          </form>

          {customZones.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2">
              <span className="text-[11px] text-slate-400">Your pins:</span>
              {customZones.map((cz) => (
                <span
                  key={cz.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-slate-200"
                >
                  <span>{cz.name}</span>
                  <button
                    type="button"
                    onClick={() => removeCustomZone(cz.id)}
                    aria-label={`Remove pin ${cz.name}`}
                    className="text-slate-400 hover:text-[#FF8CA8]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div ref={mapContainerRef} className="h-[390px] w-full sm:h-[440px]" />

      {/* Selected Destination Route & Check-In Action Bar */}
      {selectedPlace && (
        <div className="border-t border-white/10 bg-[#090C14]/90 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span className="truncate text-xs font-semibold text-white sm:text-sm">
                  {selectedPlace.name}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#00F5D4]">
                  {formatDistanceLabel(
                    getDistanceMeters(
                      activeCoords.lat,
                      activeCoords.lng,
                      selectedPlace.lat,
                      selectedPlace.lng
                    )
                  )}
                </span>
              </div>
              {activeRoute && activeRoute.placeId === selectedPlace.id && (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-mono-tabular text-slate-300">
                    Route: {(activeRoute.distanceMeters / 1000).toFixed(2)} km ·{' '}
                    {activeRoute.driveMinutes} min drive / {activeRoute.walkMinutes} min walk
                  </span>
                  {activeRoute.cautionCount > 0 ? (
                    <span className="rounded border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 px-2 py-0.5 text-[#FF8CA8]">
                      Passes near {activeRoute.cautionNames.join(', ')}
                    </span>
                  ) : (
                    <span className="rounded border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-2 py-0.5 text-[#00F5D4]">
                      Route clear of mapped caution zones
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void computeRouteToPlace(selectedPlace)}
                disabled={routingLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#00F5D4]/40 bg-[#00F5D4]/15 px-3 py-1.5 text-xs font-semibold text-[#00F5D4] transition hover:bg-[#00F5D4]/25 disabled:opacity-50"
              >
                {routingLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Navigation className="h-3.5 w-3.5" />
                )}
                {activeRoute?.placeId === selectedPlace.id ? 'Refresh Route' : 'Show Safe Route'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const estMinutes =
                    activeRoute?.placeId === selectedPlace.id
                      ? activeRoute.driveMinutes + 5
                      : Math.max(
                          10,
                          Math.round(
                            getDistanceMeters(
                              activeCoords.lat,
                              activeCoords.lng,
                              selectedPlace.lat,
                              selectedPlace.lng
                            ) /
                              500 +
                              5
                          )
                        );
                  launchCheckInToDestination(selectedPlace.name, estMinutes);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#F6E299] transition hover:bg-[#D4AF37]/25"
              >
                <Clock className="h-3.5 w-3.5" />
                Start Check-In Trip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

