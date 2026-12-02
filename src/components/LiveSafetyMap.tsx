import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, ShieldCheck, AlertTriangle, Building2, HeartPulse } from 'lucide-react';
import { useSafety } from '../context/SafetyContext';

export const LiveSafetyMap: React.FC = () => {
  const { activeCoords, zones, gpsStatus, demoCity, homeGeoFence } = useSafety();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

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
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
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

  const handleRecenter = () => {
    mapInstanceRef.current?.setView([activeCoords.lat, activeCoords.lng], 15, { animate: true });
  };

  return (
    <div className="luxury-glass relative overflow-hidden rounded-2xl">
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

        <button
          type="button"
          onClick={handleRecenter}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-medium text-[#D4AF37] transition hover:bg-[#D4AF37]/20 whitespace-nowrap shrink-0"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Center GPS
        </button>
      </div>

      <div ref={mapContainerRef} className="h-[390px] w-full sm:h-[440px]" />
    </div>
  );
};
