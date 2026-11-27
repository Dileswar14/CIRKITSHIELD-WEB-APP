import { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Flame, ShieldAlert, Wrench } from 'lucide-react';
import { HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useTheme } from '../services/themeContext';
import { HazardCategory, HazardReport } from '../types/hazard';

export type QuickFocusFilter = 'all' | 'active' | 'critical' | 'in_progress' | 'resolved';

interface MapInsightProps {
  reports: HazardReport[];
  onSelectCategory?: (cat: 'all' | HazardCategory) => void;
  selectedCategory?: 'all' | HazardCategory;
  onSelectFocus?: (focus: QuickFocusFilter) => void;
  onSelectArea?: (report: HazardReport) => void;
}

/**
 * Card A: Hotspot Area Ranking (inspired by "Ranking de bairros" in reference)
 */
export function AreaHotspotRankingCard({
  reports,
  onSelectArea,
}: {
  reports: HazardReport[];
  onSelectArea: (sampleReport: HazardReport) => void;
}) {
  const rankedAreas = useMemo(() => {
    const map = new Map<
      string,
      { areaLabel: string; subLabel: string; activeCount: number; totalCount: number; sample: HazardReport }
    >();

    reports.forEach((rep) => {
      const areaKey = `${rep.city} · ${rep.zone.split(' (')[0]}`;
      const existing = map.get(areaKey);
      const isOpen = rep.status !== 'resolved' ? 1 : 0;
      if (existing) {
        existing.activeCount += isOpen;
        existing.totalCount += 1;
      } else {
        map.set(areaKey, {
          areaLabel: rep.zone.split(' (')[0],
          subLabel: `${rep.city}, ${rep.state}`,
          activeCount: isOpen,
          totalCount: 1,
          sample: rep,
        });
      }
    });

    return Array.from(map.values())
      .sort((a, b) => b.activeCount - a.activeCount || b.totalCount - a.totalCount)
      .slice(0, 4);
  }, [reports]);

  const badgeColors = [
    'bg-[#FF9C00] text-[#011C4A]',
    'bg-[#0064FE] text-white',
    'bg-[#FF6500] text-white',
    'bg-slate-200 dark:bg-[#0E224D] text-[#011C4A] dark:text-slate-200',
  ];

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#FF9C00] rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-3 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#011C4A] dark:text-white">
            Area Hotspot Ranking
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Click an area to locate on map
          </p>
        </div>
        <span className="text-[11px] font-semibold text-[#FF6500] dark:text-[#FF9C00]">
          Active Hazards
        </span>
      </div>

      {rankedAreas.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No active areas for current filter
        </div>
      ) : (
        <div className="space-y-2">
          {rankedAreas.map((area, idx) => (
            <button
              key={`${area.areaLabel}-${area.subLabel}`}
              type="button"
              onClick={() => onSelectArea(area.sample)}
              className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#F3F6FB]/80 dark:bg-[#041029] hover:bg-blue-50/90 dark:hover:bg-[#0C204C] border border-slate-200/80 dark:border-[#1E3A73]/60 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full text-[11px] font-display font-bold flex items-center justify-center shrink-0 ${
                    badgeColors[idx] ?? badgeColors[3]
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#011C4A] dark:text-white truncate">
                    {area.areaLabel}
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                    {area.subLabel}
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-lg font-mono text-xs font-bold tabular-nums shrink-0 ${
                  area.activeCount > 0
                    ? 'bg-[#FF6500]/12 text-[#FF6500] dark:text-[#FF9C00]'
                    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {area.activeCount}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Card B: Problem -> Action -> Solution Donut Ring Chart (inspired by "PNCD executado")
 */
export function ResolutionDonutCard({
  reports,
  onSelectFocus,
}: {
  reports: HazardReport[];
  onSelectFocus: (focus: QuickFocusFilter) => void;
}) {
  const { isDark } = useTheme();
  const total = reports.length;
  const openWaiting = reports.filter(
    (r) => r.status === 'submitted' || r.status === 'triaged'
  ).length;
  const inProgress = reports.filter(
    (r) =>
      r.status === 'dispatched' ||
      r.status === 'field_cleared_pending_verification'
  ).length;
  const resolved = reports.filter((r) => r.status === 'resolved').length;

  const safeTotal = Math.max(1, total);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    {
      label: 'Waiting / Open',
      count: openWaiting,
      color: '#FF6500',
      focus: 'active' as QuickFocusFilter,
    },
    {
      label: 'Crew Fixing',
      count: inProgress,
      color: '#0064FE',
      focus: 'in_progress' as QuickFocusFilter,
    },
    {
      label: 'Solved Safe',
      count: resolved,
      color: '#10B981',
      focus: 'resolved' as QuickFocusFilter,
    },
  ];

  let cumulativeOffset = 0;

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-3 shadow-xs">
      <div>
        <h2 className="text-sm font-bold text-[#011C4A] dark:text-white">
          Solution Status Breakdown
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Problem vs Fix progress (click to filter)
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="transparent"
              stroke={isDark ? '#0E224D' : '#E2E8F0'}
              strokeWidth="12"
            />
            {segments.map((seg) => {
              const frac = seg.count / safeTotal;
              const dashLen = frac * circumference;
              const gapLen = Math.max(0, circumference - dashLen);
              const strokeDashoffset = -cumulativeOffset;
              cumulativeOffset += dashLen;
              if (seg.count === 0) return null;
              return (
                <circle
                  key={seg.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${dashLen} ${gapLen}`}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="butt"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-display text-xl font-bold text-[#011C4A] dark:text-white tabular-nums leading-none">
              {total}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              reports
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-2">
          {segments.map((seg) => (
            <button
              key={seg.label}
              type="button"
              onClick={() => onSelectFocus(seg.focus)}
              className="w-full flex items-center justify-between gap-2 text-xs hover:bg-[#F3F6FB] dark:hover:bg-[#0C204C] px-2 py-1 rounded-lg transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium truncate">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="font-mono font-bold text-[#011C4A] dark:text-white tabular-nums">
                {seg.count}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Card C: Grouped Vertical Bar Graph (Reported vs Open Hazards by Type)
 */
export function HazardCategoryGroupedBarCard({
  reports,
  selectedCategory,
  onSelectCategory,
}: {
  reports: HazardReport[];
  selectedCategory: 'all' | HazardCategory;
  onSelectCategory: (cat: 'all' | HazardCategory) => void;
}) {
  const shortNames: Record<HazardCategory, string> = {
    broken_wire: 'Wires',
    transformer_fault: 'Transf.',
    waterlogging_electrical: 'Water',
    exposed_sparking_cable: 'Spark',
    damaged_pole: 'Poles',
  };

  const bars = useMemo(() => {
    const keys = Object.keys(HAZARD_CATEGORIES) as HazardCategory[];
    return keys.map((cat) => {
      const list = reports.filter((r) => r.category === cat);
      const active = list.filter((r) => r.status !== 'resolved').length;
      return {
        cat,
        label: shortNames[cat],
        total: list.length,
        active,
      };
    });
  }, [reports]);

  const maxVal = Math.max(1, ...bars.map((b) => b.total));

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#011C4A] dark:border-t-[#60A5FA] rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#011C4A] dark:text-white">
            Hazards by Type (Bar Graph)
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Total reported vs still active
          </p>
        </div>
        {selectedCategory !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="text-[11px] font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
          >
            All
          </button>
        )}
      </div>

      <div className="h-[136px] flex items-end justify-between gap-2 pt-2 border-b border-slate-200 dark:border-[#1E3A73]/70 pb-1.5">
        {bars.map((b) => {
          const totalH = b.total === 0 ? 6 : Math.max(16, Math.round((b.total / maxVal) * 100));
          const activeH = b.active === 0 ? 4 : Math.max(12, Math.round((b.active / maxVal) * 100));
          const isSelected = selectedCategory === b.cat;

          return (
            <button
              key={b.cat}
              type="button"
              onClick={() =>
                onSelectCategory(selectedCategory === b.cat ? 'all' : b.cat)
              }
              className={`flex-1 h-full flex flex-col items-center justify-end gap-1 rounded-lg px-1 py-0.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-blue-50 dark:bg-[#0C204C]'
                  : 'hover:bg-[#F3F6FB] dark:hover:bg-[#041029]'
              }`}
            >
              <div className="w-full h-[88px] flex items-end justify-center gap-1">
                <div
                  className="w-3 rounded-t-md bg-[#0064FE] transition-all"
                  style={{ height: `${totalH}%` }}
                  title={`Reported: ${b.total}`}
                />
                <div
                  className="w-3 rounded-t-md bg-[#FF6500] transition-all"
                  style={{ height: `${activeH}%` }}
                  title={`Active: ${b.active}`}
                />
              </div>
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                {b.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-4 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0064FE]" />
          Reported
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#FF6500]" />
          Still Active
        </span>
      </div>
    </div>
  );
}

/**
 * Card D: Predominant Risk Factors (inspired by "Fatores de risco predominantes")
 */
export function PredominantRisksCard({
  reports,
  selectedCategory,
  onSelectCategory,
}: MapInsightProps) {
  const ranked = useMemo(() => {
    const keys = Object.keys(HAZARD_CATEGORIES) as HazardCategory[];
    return keys
      .map((cat) => ({
        meta: HAZARD_CATEGORIES[cat],
        count: reports.filter((r) => r.category === cat).length,
      }))
      .sort((a, b) => b.count - a.count);
  }, [reports]);

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#FF6500] rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-3 shadow-xs">
      <div>
        <h2 className="text-sm font-bold text-[#011C4A] dark:text-white">
          Top Citizen Safety Risks
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Tap any risk to filter map pins
        </p>
      </div>

      <div className="space-y-2">
        {ranked.map((item) => {
          const isSelected = selectedCategory === item.meta.id;
          return (
            <button
              key={item.meta.id}
              type="button"
              onClick={() =>
                onSelectCategory?.(isSelected ? 'all' : item.meta.id)
              }
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'bg-orange-50 dark:bg-[#261206]/80 border-[#FF6500]'
                  : 'bg-amber-50/55 dark:bg-[#041029] border-amber-200/70 dark:border-[#1E3A73]/70 hover:border-[#FF9C00]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono text-xs font-bold text-[#FF6500] dark:text-[#FF9C00] tabular-nums w-5 text-center shrink-0">
                  {item.count}
                </span>
                <span className="text-xs font-semibold text-[#011C4A] dark:text-slate-100 truncate">
                  {item.meta.shortLabel}
                </span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                {item.meta.safeDistanceMeters}m+ clear
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Venn Diagram: Report -> Problem -> Verified Solution Overlap View
 */
export function ProblemSolutionVennCard({
  reports,
  onSelectFocus,
}: {
  reports: HazardReport[];
  onSelectFocus: (focus: QuickFocusFilter) => void;
}) {
  const { isDark } = useTheme();
  const total = Math.max(1, reports.length);
  const openCount = reports.filter(
    (r) => r.status === 'submitted' || r.status === 'triaged'
  ).length;
  const crewCount = reports.filter(
    (r) =>
      r.status === 'dispatched' ||
      r.status === 'field_cleared_pending_verification'
  ).length;
  const solvedCount = reports.filter((r) => r.status === 'resolved').length;

  const openPct = Math.round((openCount / total) * 100);
  const crewPct = Math.round((crewCount / total) * 100);
  const solvedPct = Math.max(0, 100 - openPct - crewPct);
  const strokeCol = isDark ? '#071636' : '#FFFFFF';

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#011C4A] dark:text-white">
            Report &rarr; Action &rarr; Solution (Venn View)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            See how reported problems overlap with active repair crews and verified safe solutions
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectFocus('all')}
          className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
        >
          Show All
        </button>
      </div>

      <div className="flex items-center justify-center py-1">
        <svg
          viewBox="0 0 360 220"
          className="w-full max-w-[360px] h-auto"
          role="img"
          aria-label="Venn diagram connecting reported hazards, active field crew action, and verified safe solutions"
        >
          {/* Circle 1: Reported Problems (Signal/Lightning Orange) */}
          <g
            onClick={() => onSelectFocus('active')}
            className="cursor-pointer transition-transform duration-150 hover:scale-[1.03]"
            style={{ transformOrigin: '122px 128px' }}
          >
            <circle
              cx="122"
              cy="128"
              r="70"
              fill="#FF6500"
              fillOpacity="0.88"
              stroke={strokeCol}
              strokeWidth="3"
            />
            <text
              x="105"
              y="124"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="22"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {openPct}%
            </text>
            <text
              x="105"
              y="143"
              textAnchor="middle"
              fill="#FFF7ED"
              fontSize="11"
              fontWeight="600"
            >
              Open ({openCount})
            </text>
          </g>

          {/* Circle 2: Crew Action & Field Check (Electric Blue) */}
          <g
            onClick={() => onSelectFocus('in_progress')}
            className="cursor-pointer transition-transform duration-150 hover:scale-[1.03]"
            style={{ transformOrigin: '234px 128px' }}
          >
            <circle
              cx="234"
              cy="128"
              r="68"
              fill="#0064FE"
              fillOpacity="0.88"
              stroke={strokeCol}
              strokeWidth="3"
            />
            <text
              x="250"
              y="124"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="22"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {crewPct}%
            </text>
            <text
              x="250"
              y="143"
              textAnchor="middle"
              fill="#DBEAFE"
              fontSize="11"
              fontWeight="600"
            >
              Fixing ({crewCount})
            </text>
          </g>

          {/* Circle 3: Verified Safe Solutions (Emerald) */}
          <g
            onClick={() => onSelectFocus('resolved')}
            className="cursor-pointer transition-transform duration-150 hover:scale-[1.03]"
            style={{ transformOrigin: '178px 66px' }}
          >
            <circle
              cx="178"
              cy="66"
              r="48"
              fill="#10B981"
              fillOpacity="0.92"
              stroke={strokeCol}
              strokeWidth="3"
            />
            <text
              x="178"
              y="62"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="18"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {solvedPct}%
            </text>
            <text
              x="178"
              y="79"
              textAnchor="middle"
              fill="#ECFDF5"
              fontSize="10.5"
              fontWeight="600"
            >
              Solved ({solvedCount})
            </text>
          </g>
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3A73]/60 text-center text-[11px]">
        <div className="text-[#FF6500] dark:text-[#FF9C00] font-semibold">
          1. Reported ({openCount})
        </div>
        <div className="text-[#0064FE] dark:text-[#60A5FA] font-semibold">
          2. Crew Repair ({crewCount})
        </div>
        <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
          3. Verified Safe ({solvedCount})
        </div>
      </div>
    </div>
  );
}

/**
 * Simple Citizen-Friendly Report -> Problem -> Solution Flow & Proof Meter
 */
export function ReportToSolutionFlowCard({
  reports,
  onReportNew,
}: {
  reports: HazardReport[];
  onReportNew: () => void;
}) {
  const total = reports.length;
  const resolved = reports.filter((r) => r.status === 'resolved').length;
  const withPhotos = reports.filter((r) => r.beforePhoto || r.afterPhoto).length;
  const solvedRate = total === 0 ? 0 : Math.round((resolved / total) * 100);

  return (
    <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-emerald-500 rounded-2xl p-6 flex flex-col justify-between space-y-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#011C4A] dark:text-white">
            How Every Hazard Gets Solved Safely
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Simple 3-stage public safety verification flow
          </p>
        </div>
        <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
          {solvedRate}% Verified Solved
        </span>
      </div>

      {/* 3-Step Visual Chain */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-gradient-to-br from-orange-50/85 to-white dark:from-[#261206]/70 dark:to-[#041029] border border-orange-200/80 dark:border-[#FF6500]/40 space-y-1.5">
          <span className="w-8 h-8 rounded-lg bg-[#FF6500] text-white flex items-center justify-center">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="text-xs font-bold text-[#011C4A] dark:text-white">
            1. Problem Reported
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Citizen spots risk from 10m+ away &amp; snaps Before photo.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-gradient-to-br from-blue-50/85 to-white dark:from-[#0A2252]/75 dark:to-[#041029] border border-blue-200/80 dark:border-[#0064FE]/40 space-y-1.5">
          <span className="w-8 h-8 rounded-lg bg-[#0064FE] text-white flex items-center justify-center">
            <Wrench className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="text-xs font-bold text-[#011C4A] dark:text-white">
            2. Crew Dispatched
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Team cordons perimeter, fixes fault &amp; uploads After photo.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-50/85 to-white dark:from-emerald-950/35 dark:to-[#041029] border border-emerald-200/80 dark:border-emerald-500/40 space-y-1.5">
          <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="text-xs font-bold text-[#011C4A] dark:text-white">
            3. Verified &amp; Safe
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Supervisor checks 4-point safety list before closing public ticket.
          </p>
        </div>
      </div>

      {/* Progress Meter + Photo Proof Summary */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>
            <strong className="text-[#011C4A] dark:text-white tabular-nums">{withPhotos}</strong> reports with photo evidence
          </span>
          <span className="inline-flex items-center gap-1 text-[#FF6500] dark:text-[#FF9C00] font-semibold">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            Stay 10m–15m+ away
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#041029] overflow-hidden border border-slate-200/80 dark:border-[#1E3A73]">
          <div
            className="h-full bg-gradient-to-r from-[#FF6500] via-[#0064FE] to-emerald-500 transition-all duration-300"
            style={{ width: `${Math.max(8, solvedRate)}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Spot an unsafe wire or flooded box?
        </span>
        <button
          type="button"
          onClick={onReportNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Report a Hazard</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
