import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Flame,
  Globe2,
  Layers,
  Map as MapIcon,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useTheme } from '../services/themeContext';
import { HazardReport } from '../types/hazard';

export type MapLayerMode = 'default' | 'satellite' | 'terrain';

interface LeafletHazardMapProps {
  reports: HazardReport[];
  scope: 'india' | 'bhilai';
  selectedReportId?: string;
  onSelectReport?: (report: HazardReport) => void;
  onTrackReport?: (trackingCode: string) => void;
  heightClass?: string;
}

function getMarkerTheme(report: HazardReport): {
  color: string;
  ring: string;
  label: string;
} {
  if (report.status === 'resolved') {
    return {
      color: '#10B981',
      ring: 'rgba(16, 185, 129, 0.28)',
      label: 'Safely Solved',
    };
  }
  if (report.severity === 'critical') {
    return {
      color: '#FF6500',
      ring: 'rgba(255, 101, 0, 0.34)',
      label: 'Critical Risk',
    };
  }
  if (report.severity === 'high') {
    return {
      color: '#FF9C00',
      ring: 'rgba(255, 156, 0, 0.32)',
      label: 'High Risk',
    };
  }
  return {
    color: '#0064FE',
    ring: 'rgba(0, 100, 254, 0.28)',
    label: 'Medium / Dispatched',
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function LeafletHazardMap({
  reports,
  scope,
  selectedReportId,
  onSelectReport,
  onTrackReport,
  heightClass = 'h-[500px] lg:h-[580px]',
}: LeafletHazardMapProps) {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const labelOverlayRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.LayerGroup | null>(null);
  const prevScopeRef = useRef<'india' | 'bhilai'>(scope);

  const [layerMode, setLayerMode] = useState<MapLayerMode>('default');
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);

  const onSelectRef = useRef(onSelectReport);
  const onTrackRef = useRef(onTrackReport);
  onSelectRef.current = onSelectReport;
  onTrackRef.current = onTrackReport;

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      scope === 'bhilai' ? [21.1938, 81.3509] : [22.4, 79.2];
    const initialZoom = scope === 'bhilai' ? 13 : 5;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: false,
      minZoom: 4,
      maxZoom: 18,
    });

    const heatGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    heatLayerRef.current = heatGroup;
    markersLayerRef.current = markersGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      labelOverlayRef.current = null;
      markersLayerRef.current = null;
      heatLayerRef.current = null;
    };
  }, []);

  // Update Tile Layer whenever layerMode or Day/Dark theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    if (labelOverlayRef.current) {
      map.removeLayer(labelOverlayRef.current);
      labelOverlayRef.current = null;
    }

    if (layerMode === 'satellite') {
      baseLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri World Imagery',
          maxZoom: 18,
        }
      ).addTo(map);

      labelOverlayRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          opacity: 0.9,
        }
      ).addTo(map);
    } else if (layerMode === 'terrain') {
      baseLayerRef.current = L.tileLayer(
        'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
        {
          attribution: '&copy; OpenStreetMap contributors &copy; OpenTopoMap',
          maxZoom: 17,
        }
      ).addTo(map);
    } else {
      // Default Street Mode (OpenStreetMap in Day, Carto Dark Matter in Dark Mode)
      if (isDark) {
        baseLayerRef.current = L.tileLayer(
          'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
          {
            attribution: '&copy; OpenStreetMap &copy; CARTO',
            maxZoom: 19,
          }
        ).addTo(map);
      } else {
        baseLayerRef.current = L.tileLayer(
          'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          }
        ).addTo(map);
      }
    }
  }, [layerMode, isDark]);

  // Smoothly fly when scope toggles between All India and Bhilai Pilot
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (prevScopeRef.current !== scope) {
      prevScopeRef.current = scope;
      if (scope === 'bhilai') {
        map.flyTo([21.1938, 81.3509], 13, { duration: 0.7 });
      } else {
        map.flyTo([22.4, 79.2], 5, { duration: 0.7 });
      }
    }
  }, [scope]);

  // Render markers and optional heatmap circles
  useEffect(() => {
    const map = mapRef.current;
    const markersGroup = markersLayerRef.current;
    const heatGroup = heatLayerRef.current;
    if (!map || !markersGroup || !heatGroup) return;

    markersGroup.clearLayers();
    heatGroup.clearLayers();

    reports.forEach((report) => {
      const lat = report.coordinates.demoLat;
      const lng = report.coordinates.demoLng;
      const theme = getMarkerTheme(report);
      const isSelected = report.id === selectedReportId;
      const catMeta = HAZARD_CATEGORIES[report.category];

      // Optional glowing heatmap intensity ring for active hazards
      if (showHeatmap && report.status !== 'resolved') {
        const radiusMeters = scope === 'india' ? 68000 : 420;
        L.circle([lat, lng], {
          radius: radiusMeters,
          color: 'transparent',
          fillColor: theme.color,
          fillOpacity: report.severity === 'critical' ? 0.24 : 0.17,
          interactive: false,
        }).addTo(heatGroup);

        L.circle([lat, lng], {
          radius: radiusMeters * 0.52,
          color: 'transparent',
          fillColor: theme.color,
          fillOpacity: report.severity === 'critical' ? 0.34 : 0.22,
          interactive: false,
        }).addTo(heatGroup);
      }

      const sightingsCount = 1 + (report.duplicateConfirmations ?? 0);
      const pinSize = isSelected ? 24 : 18;
      const outerSize = isSelected ? 38 : 28;
      const iconHtml = `
        <div style="position:relative;width:${outerSize}px;height:${outerSize}px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;inset:0;border-radius:9999px;background:${theme.ring};${
        isSelected ? 'box-shadow:0 0 0 2px ' + theme.color + ';' : ''
      }"></span>
          <span style="position:relative;width:${pinSize}px;height:${pinSize}px;border-radius:9999px;background:${
        theme.color
      };border:2.5px solid #FFFFFF;box-shadow:0 3px 8px rgba(1,28,74,0.35);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:10px;font-weight:700;">
            ${report.status === 'resolved' ? '✓' : report.severity === 'critical' ? '!' : ''}
          </span>
          ${
            sightingsCount > 1
              ? `<span style="position:absolute;top:-5px;right:-6px;min-width:17px;height:17px;padding:0 4px;border-radius:9999px;background:#011C4A;color:#FFFFFF;border:1.5px solid #FFFFFF;font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;">${sightingsCount}</span>`
              : ''
          }
        </div>
      `;

      const icon = L.divIcon({
        html: iconHtml,
        className: 'cirkitshield-map-marker',
        iconSize: [outerSize, outerSize],
        iconAnchor: [outerSize / 2, outerSize / 2],
      });

      const marker = L.marker([lat, lng], { icon, zIndexOffset: isSelected ? 500 : 100 });

      const popupContainer = document.createElement('div');
      popupContainer.style.minWidth = '230px';
      popupContainer.style.padding = '12px 14px';
      popupContainer.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span style="font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;color:${
            isDark ? '#60A5FA' : '#0064FE'
          };">${escapeHtml(report.trackingCode)}</span>
          <span style="font-size:10px;font-weight:700;color:${theme.color};">${escapeHtml(
        theme.label
      )}</span>
        </div>
        <div style="font-size:13px;font-weight:700;color:${
          isDark ? '#FFFFFF' : '#011C4A'
        };margin-bottom:3px;">${escapeHtml(catMeta.label)}</div>
        <div style="font-size:11px;color:${
          isDark ? '#CBD5E1' : '#475569'
        };margin-bottom:4px;">
          ${escapeHtml(report.city)}, ${escapeHtml(report.state)} · ${escapeHtml(report.zone)}
        </div>
        ${
          sightingsCount > 1
            ? `<div style="font-size:11px;font-weight:700;color:#FF6500;margin-bottom:4px;">${sightingsCount} logon ne report kiya (Clustered)</div>`
            : ''
        }
        ${
          report.estimatedResolutionTime
            ? `<div style="font-size:11px;font-weight:700;color:${
                isDark ? '#60A5FA' : '#0064FE'
              };margin-bottom:8px;">ETA: ${escapeHtml(report.estimatedResolutionTime)}</div>`
            : '<div style="margin-bottom:4px;"></div>'
        }
        <button type="button" data-track-btn="true" style="width:100%;padding:6px 10px;border-radius:8px;background:#0064FE;color:#FFFFFF;font-size:11px;font-weight:600;border:none;cursor:pointer;">
          Track &amp; View Before/After →
        </button>
      `;

      const trackBtn = popupContainer.querySelector('[data-track-btn="true"]');
      if (trackBtn) {
        trackBtn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          onTrackRef.current?.(report.trackingCode);
        });
      }

      marker.bindPopup(popupContainer, { offset: [0, -6] });
      marker.on('click', () => {
        onSelectRef.current?.(report);
      });

      marker.addTo(markersGroup);
    });
  }, [reports, selectedReportId, showHeatmap, scope, isDark]);

  // Pan smoothly to newly selected report if clicked from Ranking / List cards
  const focusSelectedOnMap = (report?: HazardReport) => {
    const map = mapRef.current;
    if (!map || !report) return;
    const targetZoom = Math.max(map.getZoom(), scope === 'bhilai' ? 14 : 7);
    map.flyTo([report.coordinates.demoLat, report.coordinates.demoLng], targetZoom, {
      duration: 0.6,
    });
  };

  useEffect(() => {
    const selected = reports.find((r) => r.id === selectedReportId);
    if (selected && mapRef.current) {
      // Only gentle pan if currently zoomed in close or out of bounds
      const bounds = mapRef.current.getBounds();
      if (!bounds.contains([selected.coordinates.demoLat, selected.coordinates.demoLng])) {
        focusSelectedOnMap(selected);
      }
    }
  }, [selectedReportId]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    if (scope === 'bhilai') {
      map.flyTo([21.1938, 81.3509], 13, { duration: 0.6 });
    } else {
      map.flyTo([22.4, 79.2], 5, { duration: 0.6 });
    }
  };

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl overflow-hidden shadow-xs flex flex-col">
      {/* Map Card Top Header (Inspired by Sentinella Operational Risk Map Header) */}
      <div className="px-4 py-3 bg-gradient-to-r from-[#F3F6FB] to-white dark:from-[#041029] dark:to-[#071636] border-b border-slate-200 dark:border-[#1E3A73]/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-[#0064FE]/12 text-[#0064FE] dark:text-[#60A5FA] flex items-center justify-center">
            <MapIcon className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <div className="text-sm font-bold text-[#011C4A] dark:text-white leading-tight">
              {scope === 'india'
                ? 'Live Pan-India Risk Map'
                : 'Bhilai Pilot Sector Map'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {reports.length} hazard point{reports.length === 1 ? '' : 's'} shown · Click any pin to inspect
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Map Layer Mode Switcher: Default / Satellite / Terrain */}
          <div
            role="group"
            aria-label="Map layer mode"
            className="inline-flex items-center p-1 bg-white dark:bg-[#020B1E] border border-slate-200 dark:border-[#1E3A73] rounded-lg"
          >
            <button
              type="button"
              onClick={() => setLayerMode('default')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                layerMode === 'default'
                  ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              <Layers className="w-3 h-3" aria-hidden="true" />
              <span>Default</span>
            </button>
            <button
              type="button"
              onClick={() => setLayerMode('satellite')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                layerMode === 'satellite'
                  ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              <Globe2 className="w-3 h-3" aria-hidden="true" />
              <span>Satellite</span>
            </button>
            <button
              type="button"
              onClick={() => setLayerMode('terrain')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                layerMode === 'terrain'
                  ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              <Mountain className="w-3 h-3" aria-hidden="true" />
              <span>Terrain</span>
            </button>
          </div>

          {/* Heatmap Toggle Button */}
          <button
            type="button"
            onClick={() => setShowHeatmap((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
              showHeatmap
                ? 'bg-[#FF6500] text-white border-[#FF6500]'
                : 'bg-white dark:bg-[#020B1E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#1E3A73] hover:border-[#FF6500]'
            }`}
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Heatmap</span>
          </button>
        </div>
      </div>

      {/* Interactive Leaflet Viewport */}
      <div className={`relative z-0 isolate w-full ${heightClass}`}>
        <div ref={containerRef} className="w-full h-full" />

        {/* Custom Zoom Controls (Left Stack matching screenshot) */}
        <div className="absolute top-3 left-3 z-[400] flex flex-col bg-white/95 dark:bg-[#071636]/95 border border-slate-200 dark:border-[#1E3A73] rounded-xl shadow-md overflow-hidden">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in map"
            className="w-9 h-9 inline-flex items-center justify-center text-[#011C4A] dark:text-white hover:bg-[#F3F6FB] dark:hover:bg-[#0E2452] border-b border-slate-200 dark:border-[#1E3A73] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out map"
            className="w-9 h-9 inline-flex items-center justify-center text-[#011C4A] dark:text-white hover:bg-[#F3F6FB] dark:hover:bg-[#0E2452] border-b border-slate-200 dark:border-[#1E3A73] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset map center"
            title="Reset map view"
            className="w-9 h-9 inline-flex items-center justify-center text-[#0064FE] dark:text-[#60A5FA] hover:bg-[#F3F6FB] dark:hover:bg-[#0E2452] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Floating Risk Legend Card (Bottom-Left matching screenshot) */}
        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 dark:bg-[#071636]/95 backdrop-blur-xs border border-slate-200 dark:border-[#1E3A73] rounded-xl px-3.5 py-2.5 shadow-md space-y-1.5 text-[11px]">
          <div className="font-bold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400">
            Risk Level
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-x-4 gap-y-1 text-[#011C4A] dark:text-slate-100 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF6500] ring-2 ring-[#FF6500]/25" />
              Critical Danger
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF9C00] ring-2 ring-[#FF9C00]/25" />
              High Priority
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0064FE] ring-2 ring-[#0064FE]/25" />
              Dispatched / Medium
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/25" />
              Verified Safe
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
