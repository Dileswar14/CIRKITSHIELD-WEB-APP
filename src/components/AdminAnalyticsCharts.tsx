import { useMemo, useState } from 'react';
import { HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useTheme } from '../services/themeContext';
import { HazardCategory, HazardReport, ReportStatus } from '../types/hazard';

interface TrendPoint {
  label: string;
  critical: number;
  dispatched: number;
  resolved: number;
}

const TREND_SERIES: Record<'30d' | '7d' | '24h', TrendPoint[]> = {
  '30d': [
    { label: '01 Nov', critical: 4, dispatched: 7, resolved: 5 },
    { label: '06 Nov', critical: 6, dispatched: 5, resolved: 6 },
    { label: '11 Nov', critical: 3, dispatched: 9, resolved: 7 },
    { label: '16 Nov', critical: 8, dispatched: 11, resolved: 9 },
    { label: '21 Nov', critical: 5, dispatched: 8, resolved: 10 },
    { label: '26 Nov', critical: 4, dispatched: 9, resolved: 8 },
  ],
  '7d': [
    { label: '20 Nov', critical: 2, dispatched: 4, resolved: 3 },
    { label: '21 Nov', critical: 4, dispatched: 3, resolved: 4 },
    { label: '22 Nov', critical: 3, dispatched: 5, resolved: 4 },
    { label: '23 Nov', critical: 5, dispatched: 6, resolved: 5 },
    { label: '24 Nov', critical: 3, dispatched: 4, resolved: 6 },
    { label: '25 Nov', critical: 2, dispatched: 5, resolved: 5 },
    { label: '26 Nov', critical: 3, dispatched: 4, resolved: 3 },
  ],
  '24h': [
    { label: '00:00', critical: 1, dispatched: 1, resolved: 0 },
    { label: '04:00', critical: 0, dispatched: 1, resolved: 1 },
    { label: '08:00', critical: 2, dispatched: 3, resolved: 1 },
    { label: '12:00', critical: 3, dispatched: 4, resolved: 2 },
    { label: '16:00', critical: 2, dispatched: 3, resolved: 2 },
    { label: '20:00', critical: 1, dispatched: 2, resolved: 1 },
  ],
};

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function IncidentFrequencyChart() {
  const { isDark } = useTheme();
  const [timeframe, setTimeframe] = useState<'30d' | '7d' | '24h'>('30d');
  const [hoverIdx, setHoverIdx] = useState<number>(3);

  const series = TREND_SERIES[timeframe];
  const width = 560;
  const height = 210;
  const padX = 36;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    4,
    ...series.flatMap((p) => [p.critical, p.dispatched, p.resolved])
  );

  const mapPoints = (key: 'critical' | 'dispatched' | 'resolved') =>
    series.map((pt, i) => ({
      x: padX + (i / Math.max(1, series.length - 1)) * plotW,
      y: padTop + plotH - (pt[key] / maxVal) * plotH,
    }));

  const dispatchedPts = mapPoints('dispatched');
  const criticalPts = mapPoints('critical');
  const resolvedPts = mapPoints('resolved');

  const safeHoverIdx = Math.min(hoverIdx, series.length - 1);
  const hovered = series[safeHoverIdx];
  const hoverPt = dispatchedPts[safeHoverIdx];

  const svgTheme = isDark
    ? {
        gridStroke: 'rgba(147,197,253,0.12)',
        axisText: '#94A3B8',
        hoverLine: 'rgba(147,197,253,0.28)',
        dotStroke: '#071636',
        activeLabel: '#FFFFFF',
        tooltipBg: '#0B1F48',
        tooltipStroke: 'rgba(96,165,250,0.35)',
        tooltipTitle: '#FFFFFF',
        tooltipSub: '#CBD5E1',
      }
    : {
        gridStroke: 'rgba(1,28,74,0.08)',
        axisText: '#64748B',
        hoverLine: 'rgba(1,28,74,0.18)',
        dotStroke: '#FFFFFF',
        activeLabel: '#011C4A',
        tooltipBg: '#011C4A',
        tooltipStroke: 'rgba(1,28,74,0.2)',
        tooltipTitle: '#FFFFFF',
        tooltipSub: '#E2E8F0',
      };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#011C4A] dark:text-white">
            Incident Frequency (Demo Trend)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hover points to inspect critical, dispatched, and resolved counts
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 rounded-lg">
          {(
            [
              ['30d', '30 days'],
              ['7d', '7 days'],
              ['24h', '24 hours'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTimeframe(id);
                setHoverIdx(2);
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                timeframe === id
                  ? 'bg-white dark:bg-[#0E2656] text-[#011C4A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Multi-series smooth line chart showing demo incident trends"
        >
          <defs>
            <linearGradient id="dispGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0064FE" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0064FE" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Y Gridlines */}
          {[0, 0.33, 0.66, 1].map((ratio, idx) => {
            const y = padTop + plotH * (1 - ratio);
            const val = Math.round(maxVal * ratio);
            return (
              <g key={idx}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke={svgTheme.gridStroke}
                  strokeDasharray="3 3"
                />
                <text
                  x={padX - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill={svgTheme.axisText}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Area under Dispatched */}
          {dispatchedPts.length > 1 && (
            <path
              d={`${buildSmoothPath(dispatchedPts)} L ${dispatchedPts[dispatchedPts.length - 1].x} ${padTop + plotH} L ${dispatchedPts[0].x} ${padTop + plotH} Z`}
              fill="url(#dispGrad)"
            />
          )}

          {/* Curves */}
          <path
            d={buildSmoothPath(dispatchedPts)}
            fill="none"
            stroke="#0064FE"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d={buildSmoothPath(criticalPts)}
            fill="none"
            stroke="#FF6500"
            strokeWidth="2.25"
            strokeLinecap="round"
          />
          <path
            d={buildSmoothPath(resolvedPts)}
            fill="none"
            stroke="#FF9C00"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="4 3"
          />

          {/* Interactive Hover Columns */}
          {series.map((pt, i) => {
            const x = dispatchedPts[i].x;
            const isHovered = i === safeHoverIdx;
            return (
              <g
                key={pt.label}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => setHoverIdx(i)}
              >
                <rect
                  x={x - 24}
                  y={padTop}
                  width="48"
                  height={plotH}
                  fill="transparent"
                />
                {isHovered && (
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotH}
                    stroke={svgTheme.hoverLine}
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={dispatchedPts[i].x}
                  cy={dispatchedPts[i].y}
                  r={isHovered ? 5 : 3}
                  fill="#0064FE"
                  stroke={svgTheme.dotStroke}
                  strokeWidth="2"
                />
                <circle
                  cx={criticalPts[i].x}
                  cy={criticalPts[i].y}
                  r={isHovered ? 4.5 : 2.5}
                  fill="#FF6500"
                  stroke={svgTheme.dotStroke}
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  fill={isHovered ? svgTheme.activeLabel : svgTheme.axisText}
                  fontSize="10.5"
                  fontWeight={isHovered ? '600' : '400'}
                >
                  {pt.label}
                </text>
              </g>
            );
          })}

          {/* Tooltip Pill */}
          {hovered && hoverPt && (
            <g
              transform={`translate(${Math.min(width - 155, Math.max(padX, hoverPt.x - 65))}, ${Math.max(4, hoverPt.y - 46)})`}
              pointerEvents="none"
            >
              <rect
                width="138"
                height="40"
                rx="8"
                fill={svgTheme.tooltipBg}
                stroke={svgTheme.tooltipStroke}
              />
              <text x="10" y="16" fill={svgTheme.tooltipTitle} fontSize="10.5" fontWeight="600">
                {hovered.label} (Demo)
              </text>
              <text
                x="10"
                y="31"
                fill={svgTheme.tooltipSub}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                Disp:{hovered.dispatched} Crit:{hovered.critical} Sol:{hovered.resolved}
              </text>
            </g>
          )}
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0064FE]" />
            Dispatched
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF6500]" />
            Critical Alerts
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9C00]" />
            Verified Resolved
          </span>
        </div>
      </div>
    </div>
  );
}

const CATEGORY_BAR_COLORS: Record<
  HazardCategory,
  { light: string; dark: string; short: string }
> = {
  broken_wire: { light: '#FF6500', dark: '#FF6500', short: 'Broken Wires' },
  transformer_fault: { light: '#FF9C00', dark: '#FF9C00', short: 'Transformers' },
  waterlogging_electrical: { light: '#0064FE', dark: '#0064FE', short: 'Waterlogging' },
  exposed_sparking_cable: { light: '#3B82F6', dark: '#60A5FA', short: 'Exposed Cables' },
  damaged_pole: { light: '#011C4A', dark: '#93C5FD', short: 'Damaged Poles' },
};

export function CategoryBarChart({
  reports,
  selectedCategory,
  onSelectCategory,
}: {
  reports: HazardReport[];
  selectedCategory: 'all' | HazardCategory;
  onSelectCategory: (cat: 'all' | HazardCategory) => void;
}) {
  const { isDark } = useTheme();
  const counts = useMemo(() => {
    const keys = Object.keys(HAZARD_CATEGORIES) as HazardCategory[];
    return keys.map((cat) => ({
      cat,
      label: CATEGORY_BAR_COLORS[cat].short,
      color: isDark
        ? CATEGORY_BAR_COLORS[cat].dark
        : CATEGORY_BAR_COLORS[cat].light,
      total: reports.filter((r) => r.category === cat).length,
      open: reports.filter((r) => r.category === cat && r.status !== 'resolved').length,
    }));
  }, [reports, isDark]);

  const maxCount = Math.max(1, ...counts.map((c) => c.total));

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 flex flex-col justify-between space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#011C4A] dark:text-white">
            Hazard Categories (Bar Chart)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any bar to filter the queue by hazard type
          </p>
        </div>
        {selectedCategory !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="text-xs font-medium text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
          >
            Show all
          </button>
        )}
      </div>

      {/* Vertical Bar Chart */}
      <div className="h-[176px] pt-4 flex items-end justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-2">
        {counts.map((item) => {
          const heightPct = Math.max(14, Math.round((item.total / maxCount) * 100));
          const isSelected = selectedCategory === item.cat;
          return (
            <button
              key={item.cat}
              type="button"
              onClick={() =>
                onSelectCategory(selectedCategory === item.cat ? 'all' : item.cat)
              }
              className={`flex-1 h-full flex flex-col items-center justify-end gap-2 group cursor-pointer rounded-lg px-1 py-1 transition-colors ${
                isSelected
                  ? 'bg-[#F3F6FB] dark:bg-white/10'
                  : 'hover:bg-[#F3F6FB]/70 dark:hover:bg-white/5'
              }`}
            >
              <span className="text-xs font-mono font-bold text-[#011C4A] dark:text-white tabular-nums">
                {item.total}
              </span>
              <div className="w-full max-w-[40px] h-[110px] flex items-end justify-center">
                <div
                  className="w-full rounded-t-lg transition-all duration-200 group-hover:brightness-110"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: item.color,
                    opacity:
                      selectedCategory === 'all' || isSelected ? 1 : 0.4,
                  }}
                />
              </div>
              <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300 text-center leading-tight line-clamp-2">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
        <span>Total Categories: 5</span>
        <span>Open Across Categories: {reports.filter((r) => r.status !== 'resolved').length}</span>
      </div>
    </div>
  );
}

export function StatusVennDiagram({
  reports,
  onSelectStatus,
}: {
  reports: HazardReport[];
  onSelectStatus: (status: 'all' | ReportStatus) => void;
}) {
  const { isDark } = useTheme();
  const total = Math.max(1, reports.length);

  const activeFieldCount = reports.filter(
    (r) => r.status === 'dispatched' || r.status === 'triaged'
  ).length;
  const submittedCount = reports.filter((r) => r.status === 'submitted').length;
  const pendingVerifyCount = reports.filter(
    (r) => r.status === 'field_cleared_pending_verification'
  ).length;
  const resolvedCount = reports.filter((r) => r.status === 'resolved').length;

  const activePct = Math.round((activeFieldCount / total) * 100);
  const triagePct = Math.round(((submittedCount + pendingVerifyCount) / total) * 100);
  const resolvedPct = Math.max(0, 100 - activePct - triagePct);

  const ringStroke = isDark ? '#071636' : '#FFFFFF';
  const resolvedBubbleBg = isDark ? '#0B2459' : '#011C4A';

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 flex flex-col justify-between space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#011C4A] dark:text-white">
            Statistics (Venn View)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click a bubble to filter active queue
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectStatus('all')}
          className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#011C4A] dark:hover:text-white cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Overlapping Proportional Venn / Bubble Diagram */}
      <div className="relative h-[205px] w-full flex items-center justify-center">
        <svg
          viewBox="0 0 320 210"
          className="w-full h-full max-w-[320px]"
          role="img"
          aria-label="Proportional Venn bubble chart of report lifecycle stages"
        >
          {/* Bubble 1: Active / Dispatched (Electric Blue) */}
          <g
            className="cursor-pointer transition-transform duration-150 hover:scale-[1.03]"
            style={{ transformOrigin: '115px 115px' }}
            onClick={() => onSelectStatus('dispatched')}
          >
            <circle
              cx="115"
              cy="115"
              r="68"
              fill="#0064FE"
              fillOpacity="0.93"
              stroke={ringStroke}
              strokeWidth="2.5"
            />
            <text
              x="115"
              y="111"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="24"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {activePct}%
            </text>
            <text
              x="115"
              y="130"
              textAnchor="middle"
              fill="#DBEAFE"
              fontSize="11"
              fontWeight="500"
            >
              Dispatched
            </text>
          </g>

          {/* Bubble 2: Triage & Pending Verification (Lightning Orange) */}
          <g
            className="cursor-pointer transition-transform duration-150 hover:scale-[1.03]"
            style={{ transformOrigin: '212px 136px' }}
            onClick={() => onSelectStatus('field_cleared_pending_verification')}
          >
            <circle
              cx="212"
              cy="136"
              r="52"
              fill="#FF6500"
              fillOpacity="0.95"
              stroke={ringStroke}
              strokeWidth="2.5"
            />
            <text
              x="212"
              y="133"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="20"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {triagePct}%
            </text>
            <text
              x="212"
              y="150"
              textAnchor="middle"
              fill="#FFEDD5"
              fontSize="10"
              fontWeight="500"
            >
              Triage / Verify
            </text>
          </g>

          {/* Bubble 3: Verified & Resolved */}
          <g
            className="cursor-pointer transition-transform duration-150 hover:scale-[1.03]"
            style={{ transformOrigin: '205px 54px' }}
            onClick={() => onSelectStatus('resolved')}
          >
            <circle
              cx="205"
              cy="54"
              r="38"
              fill={resolvedBubbleBg}
              stroke="#FF9C00"
              strokeWidth="2.5"
            />
            <text
              x="205"
              y="52"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="15"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {resolvedPct}%
            </text>
            <text
              x="205"
              y="67"
              textAnchor="middle"
              fill="#FF9C00"
              fontSize="9.5"
              fontWeight="600"
            >
              Resolved ({resolvedCount})
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Dispatched: {activeFieldCount}</span>
        <span>Awaiting Action: {submittedCount + pendingVerifyCount}</span>
        <span>Verified: {resolvedCount}</span>
      </div>
    </div>
  );
}
