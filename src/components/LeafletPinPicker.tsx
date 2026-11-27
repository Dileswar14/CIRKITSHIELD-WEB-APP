import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Globe2, Layers, Minus, Plus, RotateCcw } from 'lucide-react';
import { projectIndiaLatLngToPct } from '../data/indiaLocations';
import { useTheme } from '../services/themeContext';
import { HazardReport } from '../types/hazard';

interface LeafletPinPickerProps {
  lat: number;
  lng: number;
  scope: 'india' | 'bhilai';
  nearbyReports?: HazardReport[];
  onLocationPick: (coords: { lat: number; lng: number; xPct: number; yPct: number }) => void;
  heightClass?: string;
}

export function LeafletPinPicker({
  lat,
  lng,
  scope,
  nearbyReports = [],
  onLocationPick,
  heightClass = 'h-[360px]',
}: LeafletPinPickerProps) {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const nearbyLayerRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onLocationPick);
  onPickRef.current = onLocationPick;

  const [satellite, setSatellite] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: scope === 'bhilai' ? 14 : 12,
      zoomControl: false,
      minZoom: 4,
      maxZoom: 18,
    });

    const nearbyGroup = L.layerGroup().addTo(map);
    nearbyLayerRef.current = nearbyGroup;

    const pinIcon = L.divIcon({
      className: 'cirkitshield-pin-picker',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#FF6500;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(1,28,74,0.45);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:12px;font-weight:800;">●</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([lat, lng], {
      icon: pinIcon,
      draggable: true,
      zIndexOffset: 600,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      const roundedLat = Number(pos.lat.toFixed(4));
      const roundedLng = Number(pos.lng.toFixed(4));
      const pct = projectIndiaLatLngToPct(roundedLat, roundedLng);
      onPickRef.current({ lat: roundedLat, lng: roundedLng, xPct: pct.xPct, yPct: pct.yPct });
    });

    map.on('click', (evt: L.LeafletMouseEvent) => {
      const roundedLat = Number(evt.latlng.lat.toFixed(4));
      const roundedLng = Number(evt.latlng.lng.toFixed(4));
      marker.setLatLng([roundedLat, roundedLng]);
      const pct = projectIndiaLatLngToPct(roundedLat, roundedLng);
      onPickRef.current({ lat: roundedLat, lng: roundedLng, xPct: pct.xPct, yPct: pct.yPct });
    });

    mapRef.current = map;
    pickerMarkerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      pickerMarkerRef.current = null;
      nearbyLayerRef.current = null;
    };
  }, []);

  // Tile switcher
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }

    if (satellite) {
      tileRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 18, attribution: '&copy; Esri Imagery' }
      ).addTo(map);
    } else if (isDark) {
      tileRef.current = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        { maxZoom: 19, attribution: '&copy; OSM &copy; CARTO' }
      ).addTo(map);
    } else {
      tileRef.current = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 19, attribution: '&copy; OpenStreetMap' }
      ).addTo(map);
    }
  }, [satellite, isDark]);

  // Sync pin position when PIN / GPS / city preset updates lat/lng
  useEffect(() => {
    const map = mapRef.current;
    const marker = pickerMarkerRef.current;
    if (!map || !marker) return;
    const current = marker.getLatLng();
    if (Math.abs(current.lat - lat) > 0.0005 || Math.abs(current.lng - lng) > 0.0005) {
      marker.setLatLng([lat, lng]);
      map.flyTo([lat, lng], scope === 'bhilai' ? 14 : 12, { duration: 0.5 });
    }
  }, [lat, lng, scope]);

  // Show active nearby open reports so citizen visually spots potential duplicates
  useEffect(() => {
    const group = nearbyLayerRef.current;
    if (!group) return;
    group.clearLayers();

    nearbyReports
      .filter((r) => r.status !== 'resolved')
      .forEach((rep) => {
        L.circleMarker([rep.coordinates.demoLat, rep.coordinates.demoLng], {
          radius: 7,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#0064FE',
          fillOpacity: 0.85,
        })
          .bindTooltip(`${rep.trackingCode}: ${rep.landmark}`, { direction: 'top' })
          .addTo(group);
      });
  }, [nearbyReports]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-600 dark:text-slate-300">
          Click map or drag orange pin · Blue dots = open hazards
        </span>
        <button
          type="button"
          onClick={() => setSatellite((s) => !s)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
            satellite
              ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white border-[#011C4A] dark:border-[#0064FE]'
              : 'bg-[#F3F6FB] dark:bg-[#041029] text-[#011C4A] dark:text-slate-200 border-slate-200 dark:border-[#1E3A73]'
          }`}
        >
          {satellite ? <Layers className="w-3 h-3" /> : <Globe2 className="w-3 h-3" />}
          <span>{satellite ? 'Street Map' : 'Satellite View'}</span>
        </button>
      </div>

      <div
        className={`relative z-0 isolate w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 dark:border-[#1E3A73]`}
      >
        <div ref={containerRef} className="w-full h-full" />

        <div className="absolute top-2.5 left-2.5 z-[400] flex flex-col bg-white/95 dark:bg-[#071636]/95 border border-slate-200 dark:border-[#1E3A73] rounded-lg shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in pin map"
            className="w-8 h-8 inline-flex items-center justify-center text-[#011C4A] dark:text-white hover:bg-[#F3F6FB] dark:hover:bg-[#0E2452] border-b border-slate-200 dark:border-[#1E3A73] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out pin map"
            className="w-8 h-8 inline-flex items-center justify-center text-[#011C4A] dark:text-white hover:bg-[#F3F6FB] dark:hover:bg-[#0E2452] border-b border-slate-200 dark:border-[#1E3A73] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.flyTo([lat, lng], scope === 'bhilai' ? 14 : 12)}
            aria-label="Center on picked pin"
            className="w-8 h-8 inline-flex items-center justify-center text-[#0064FE] dark:text-[#60A5FA] hover:bg-[#F3F6FB] dark:hover:bg-[#0E2452] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
