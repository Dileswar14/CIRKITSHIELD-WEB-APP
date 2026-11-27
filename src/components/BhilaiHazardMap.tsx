import { useState } from 'react';
import { LocateFixed, Minus, Plus, RotateCcw } from 'lucide-react';
import { BHILAI_ZONES, HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { INDIA_CITY_PRESETS, projectIndiaLatLngToPct } from '../data/indiaLocations';
import { useTheme } from '../services/themeContext';
import { HazardReport } from '../types/hazard';

interface BhilaiHazardMapProps {
  reports: HazardReport[];
  selectedReportId?: string;
  onSelectReport?: (report: HazardReport) => void;
  /** Enables click-to-place pin mode for the /report form */
  interactivePinMode?: boolean;
  customPin?: { xPct: number; yPct: number };
  onPinChange?: (coords: { xPct: number; yPct: number; lat?: number; lng?: number }) => void;
  heightClass?: string;
  /** Default view scope: Pan-India overview or Bhilai Sector Pilot grid */
  scope?: 'india' | 'bhilai';
}

function getPinColor(report: HazardReport): {
  fill: string;
  ring: string;
} {
  if (report.status === 'resolved') {
    return { fill: '#15803D', ring: 'rgba(21,128,61,0.22)' };
  }
  if (report.severity === 'critical') {
    return { fill: '#FF6500', ring: 'rgba(255,101,0,0.24)' };
  }
  if (report.severity === 'high') {
    return { fill: '#FF9C00', ring: 'rgba(255,156,0,0.24)' };
  }
  return { fill: '#0064FE', ring: 'rgba(0,100,254,0.22)' };
}

export function BhilaiHazardMap({
  reports,
  selectedReportId,
  onSelectReport,
  interactivePinMode = false,
  customPin,
  onPinChange,
  heightClass = 'h-[480px] sm:h-[540px]',
  scope = 'india',
}: BhilaiHazardMapProps) {
  const [zoom, setZoom] = useState(1);
  const { isDark } = useTheme();

  const mapColors = isDark
    ? {
        canvas: '#04122E',
        grid: '#0E2452',
        landFill: '#081A40',
        landStroke: '#1E3A73',
        accentBlock: '#0C2354',
        cityDot: '#60A5FA',
        cityText: '#CBD5E1',
        waterFill: '#0A2558',
        waterStroke: '#0064FE',
        waterText: '#93C5FD',
        roadOuter: '#1E3A73',
        roadInner: '#081A40',
        roadLabel: '#CBD5E1',
        zoneText: '#E2E8F0',
        pinStroke: '#04122E',
        tooltipBg: '#0064FE',
      }
    : {
        canvas: '#F3F6FB',
        grid: '#E2E8F0',
        landFill: '#FFFFFF',
        landStroke: '#CBD5E1',
        accentBlock: '#E8F1FD',
        cityDot: '#64748B',
        cityText: '#475569',
        waterFill: '#DBEAFE',
        waterStroke: '#93C5FD',
        waterText: '#1E40AF',
        roadOuter: '#CBD5E1',
        roadInner: '#FFFFFF',
        roadLabel: '#475569',
        zoneText: '#334155',
        pinStroke: '#FFFFFF',
        tooltipBg: '#011C4A',
      };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!interactivePinMode || !onPinChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.min(92, Math.max(8, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.min(92, Math.max(8, Math.round(((e.clientY - rect.top) / rect.height) * 100)));

    if (scope === 'india') {
      const lng = Number((67.5 + (xPct / 100) * (97.5 - 67.5)).toFixed(3));
      const lat = Number((37.0 - (yPct / 100) * (37.0 - 7.0)).toFixed(3));
      onPinChange({ xPct, yPct, lat, lng });
    } else {
      onPinChange({ xPct, yPct });
    }
  };

  const visibleReports =
    scope === 'bhilai'
      ? reports.filter((r) => r.city.toLowerCase() === 'bhilai')
      : reports;

  return (
    <div
      className={`relative w-full ${heightClass} bg-[#F3F6FB] dark:bg-[#04122E] border border-slate-200 dark:border-[#1E3A73]/70 rounded-xl overflow-hidden select-none`}
    >
      {/* Map Header Overlay */}
      <div className="absolute top-3 left-3 z-10 bg-white/95 dark:bg-[#071636]/95 border border-slate-200 dark:border-[#1E3A73] rounded-lg px-3 py-1.5 text-xs text-[#011C4A] dark:text-slate-100 font-medium">
        <span>
          {scope === 'india'
            ? 'All-India Public Hazard View (Demo Coordinates)'
            : 'Bhilai Pilot Sector Grid (Demo GIS View)'}
        </span>
      </div>

      {/* Zoom Controls */}
      {!interactivePinMode && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-white/95 dark:bg-[#071636]/95 border border-slate-200 dark:border-[#1E3A73] rounded-lg p-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-[#F3F6FB] dark:hover:bg-slate-800 text-[#011C4A] dark:text-slate-100 cursor-pointer"
            aria-label="Zoom in map"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-[#F3F6FB] dark:hover:bg-slate-800 text-[#011C4A] dark:text-slate-100 cursor-pointer"
            aria-label="Zoom out map"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-[#F3F6FB] dark:hover:bg-slate-800 text-[#011C4A] dark:text-slate-100 cursor-pointer"
            aria-label="Reset map zoom"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Vector Spatial Map */}
      <div
        className="w-full h-full transition-transform duration-200 origin-center"
        style={{ transform: `scale(${zoom})` }}
      >
        <svg
          viewBox="0 0 1000 620"
          className={`w-full h-full ${interactivePinMode ? 'cursor-crosshair' : ''}`}
          role="img"
          aria-label={
            scope === 'india'
              ? 'Interactive All-India map showing electrical hazard locations'
              : 'Interactive vector map of Bhilai urban sectors showing electrical hazard locations'
          }
          onClick={handleSvgClick}
        >
          <rect width="1000" height="620" fill={mapColors.canvas} />

          {/* Subtle latitude/longitude or sector grid */}
          <g stroke={mapColors.grid} strokeWidth="1">
            {Array.from({ length: 19 }).map((_, idx) => (
              <line key={`v-${idx}`} x1={(idx + 1) * 50} y1="0" x2={(idx + 1) * 50} y2="620" />
            ))}
            {Array.from({ length: 11 }).map((_, idx) => (
              <line key={`h-${idx}`} x1="0" y1={(idx + 1) * 52} x2="1000" y2={(idx + 1) * 52} />
            ))}
          </g>

          {scope === 'india' ? (
            <>
              {/* Stylized India Geographic Silhouette */}
              <path
                d="M 285 52 L 345 48 L 395 75 L 430 118 L 460 165 L 545 190 L 650 212 L 735 198 L 795 165 L 860 155 L 880 198 L 835 245 L 800 280 L 765 262 L 705 270 L 675 305 L 655 348 L 595 385 L 525 435 L 455 495 L 415 555 L 368 585 L 332 548 L 298 485 L 258 415 L 222 335 L 155 292 L 138 252 L 195 232 L 210 190 L 245 145 L 255 95 Z"
                fill={mapColors.landFill}
                stroke={mapColors.landStroke}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />

              {/* Key Reference Cities across India */}
              {INDIA_CITY_PRESETS.filter((c) =>
                ['New Delhi', 'Mumbai', 'Bengaluru', 'Chennai', 'Kolkata', 'Hyderabad', 'Bhilai', 'Pune', 'Jaipur', 'Guwahati'].includes(c.city)
              ).map((city) => {
                const pos = projectIndiaLatLngToPct(city.lat, city.lng);
                const cx = (pos.xPct / 100) * 1000;
                const cy = (pos.yPct / 100) * 620;
                return (
                  <g key={city.city} pointerEvents="none">
                    <circle cx={cx} cy={cy} r="3" fill={mapColors.cityDot} opacity="0.7" />
                    <text
                      x={cx}
                      y={cy + 14}
                      textAnchor="middle"
                      fill={mapColors.cityText}
                      fontSize="10.5"
                      fontWeight="600"
                    >
                      {city.city}
                    </text>
                  </g>
                );
              })}
            </>
          ) : (
            <>
              {/* Bhilai Civic Sector Layout */}
              <rect x="430" y="255" width="140" height="90" rx="8" fill={mapColors.accentBlock} stroke={mapColors.landStroke} />
              <rect x="230" y="340" width="180" height="120" rx="8" fill={mapColors.landFill} stroke={mapColors.landStroke} />
              <rect x="460" y="385" width="165" height="125" rx="8" fill={mapColors.landFill} stroke={mapColors.landStroke} />
              <rect x="640" y="280" width="160" height="110" rx="8" fill={mapColors.landFill} stroke={mapColors.landStroke} />
              <rect x="595" y="425" width="175" height="120" rx="8" fill={mapColors.landFill} stroke={mapColors.landStroke} />
              <rect x="110" y="210" width="140" height="115" rx="8" fill={mapColors.landFill} stroke={mapColors.landStroke} />

              <path
                d="M 790 465 C 835 450, 905 465, 925 510 C 940 545, 880 575, 825 565 C 780 555, 765 485, 790 465 Z"
                fill={mapColors.waterFill}
                stroke={mapColors.waterStroke}
                strokeWidth="1.5"
              />
              <text x="850" y="520" textAnchor="middle" fill={mapColors.waterText} fontSize="11" fontWeight="500">
                Maroda Tank
              </text>

              <path
                d="M 40 245 Q 290 190 520 185 T 960 155"
                fill="none"
                stroke={mapColors.roadOuter}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M 40 245 Q 290 190 520 185 T 960 155"
                fill="none"
                stroke={mapColors.roadInner}
                strokeWidth="7"
                strokeLinecap="round"
              />
              <text x="380" y="172" fill={mapColors.roadLabel} fontSize="11" fontWeight="600">
                G.E. Road Corridor (NH-53)
              </text>

              <path
                d="M 495 90 L 495 300 L 540 440 L 660 560"
                fill="none"
                stroke={mapColors.roadOuter}
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M 495 90 L 495 300 L 540 440 L 660 560"
                fill="none"
                stroke={mapColors.roadInner}
                strokeWidth="5"
                strokeLinecap="round"
              />
              <circle cx="500" cy="300" r="22" fill={mapColors.landFill} stroke={mapColors.landStroke} strokeWidth="2" />

              {BHILAI_ZONES.map((zone) => {
                const cx = (zone.xPct / 100) * 1000;
                const cy = (zone.yPct / 100) * 620;
                return (
                  <g key={zone.id} pointerEvents="none">
                    <circle cx={cx} cy={cy} r="3" fill={mapColors.cityDot} opacity="0.65" />
                    <text
                      x={cx}
                      y={cy + 16}
                      textAnchor="middle"
                      fill={mapColors.zoneText}
                      fontSize="11"
                      fontWeight="600"
                    >
                      {zone.name.split(' (')[0]}
                    </text>
                  </g>
                );
              })}
            </>
          )}

          {/* Report Incident Pins */}
          {!interactivePinMode &&
            visibleReports.map((report) => {
              const projected =
                scope === 'india'
                  ? projectIndiaLatLngToPct(
                      report.coordinates.demoLat,
                      report.coordinates.demoLng
                    )
                  : { xPct: report.coordinates.xPct, yPct: report.coordinates.yPct };

              const cx = (projected.xPct / 100) * 1000;
              const cy = (projected.yPct / 100) * 620;
              const isSelected = report.id === selectedReportId;
              const colors = getPinColor(report);
              const categoryMeta = HAZARD_CATEGORIES[report.category];

              return (
                <g
                  key={report.id}
                  transform={`translate(${cx}, ${cy})`}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectReport?.(report);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${report.trackingCode}: ${categoryMeta.shortLabel} in ${report.city}, ${report.state}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectReport?.(report);
                    }
                  }}
                >
                  <circle r={isSelected ? 22 : 16} fill={colors.ring} />
                  <circle
                    r={isSelected ? 10 : 8}
                    fill={colors.fill}
                    stroke={mapColors.pinStroke}
                    strokeWidth="2.5"
                  />
                  {isSelected && (
                    <g transform="translate(14, -14)">
                      <rect x="0" y="-10" width="148" height="24" rx="6" fill={mapColors.tooltipBg} />
                      <text
                        x="8"
                        y="5"
                        fill="#FFFFFF"
                        fontSize="10.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                      >
                        {report.trackingCode}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

          {/* Interactive Pin Placement for /report */}
          {interactivePinMode && customPin && (
            <g
              transform={`translate(${(customPin.xPct / 100) * 1000}, ${(customPin.yPct / 100) * 620})`}
              pointerEvents="none"
            >
              <circle r="22" fill="rgba(0,100,254,0.18)" />
              <circle r="9" fill="#0064FE" stroke={mapColors.pinStroke} strokeWidth="2.5" />
            </g>
          )}
        </svg>
      </div>

      {/* Bottom Legend / Instruction Strip */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
        {interactivePinMode ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#011C4A] dark:text-slate-100">
            <LocateFixed className="w-3.5 h-3.5 text-[#0064FE] dark:text-blue-400" aria-hidden="true" />
            Click anywhere on the map to adjust approximate hazard location
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF6500]" aria-hidden="true" />
              Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF9C00]" aria-hidden="true" />
              High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0064FE]" aria-hidden="true" />
              Medium / Dispatched
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-700 dark:bg-emerald-500" aria-hidden="true" />
              Verified &amp; Resolved
            </span>
          </div>
        )}
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Public view omits all citizen personal info
        </span>
      </div>
    </div>
  );
}
