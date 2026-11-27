import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  CloudRain,
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AreaHotspotRankingCard,
  HazardCategoryGroupedBarCard,
  PredominantRisksCard,
  ProblemSolutionVennCard,
  QuickFocusFilter,
  ReportToSolutionFlowCard,
  ResolutionDonutCard,
} from '../components/HazardMapDiagrams';
import { LeafletHazardMap } from '../components/LeafletHazardMap';
import {
  CategoryIcon,
  formatIstTimestamp,
  ReportStatusLabel,
  SeverityLabel,
} from '../components/StatusText';
import { HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import { HazardCategory, HazardReport, ReportStatus, WeatherRiskForecast } from '../types/hazard';

export function MapPage() {
  const { lang, t } = useLanguage();
  const {
    reports,
    unreadCount,
    openAlertBox,
    duplicateRadiusMeters,
    setDuplicateRadiusMeters,
  } = useReports();
  const { navigate } = useRouter();

  const [mapScope, setMapScope] = useState<'india' | 'bhilai'>('india');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | HazardCategory>('all');
  const [focusFilter, setFocusFilter] = useState<QuickFocusFilter>('all');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [selectedId, setSelectedId] = useState<string | undefined>(reports[0]?.id);
  const [weather, setWeather] = useState<WeatherRiskForecast | null>(null);

  useEffect(() => {
    let active = true;
    const coords =
      mapScope === 'bhilai'
        ? { lat: 21.1938, lng: 81.3509, city: 'Bhilai' }
        : { lat: 21.1938, lng: 81.3509, city: 'Bhilai Pilot Hub' };
    fetch(`/api/weather?lat=${coords.lat}&lng=${coords.lng}&city=${encodeURIComponent(coords.city)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: WeatherRiskForecast | null) => {
        if (active && data && data.riskLevel) setWeather(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mapScope]);

  // Scope-level reports (before status/category pills) for accurate top KPI cards
  const scopedReports = useMemo(() => {
    return reports.filter((r) => {
      if (mapScope === 'bhilai' && r.city.toLowerCase() !== 'bhilai') return false;
      if (stateFilter !== 'all' && r.state !== stateFilter) return false;
      return true;
    });
  }, [reports, mapScope, stateFilter]);

  const availableStates = useMemo(() => {
    return Array.from(new Set(reports.map((r) => r.state))).sort();
  }, [reports]);

  const filteredReports = useMemo(() => {
    return scopedReports.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (focusFilter === 'active' && r.status === 'resolved') return false;
      if (
        focusFilter === 'critical' &&
        (r.severity !== 'critical' || r.status === 'resolved')
      )
        return false;
      if (
        focusFilter === 'in_progress' &&
        r.status !== 'dispatched' &&
        r.status !== 'field_cleared_pending_verification'
      )
        return false;
      if (focusFilter === 'resolved' && r.status !== 'resolved') return false;
      return true;
    });
  }, [scopedReports, categoryFilter, focusFilter]);

  const selectedReport: HazardReport | undefined =
    filteredReports.find((r) => r.id === selectedId) ?? filteredReports[0];

  const kpiStats = useMemo(() => {
    const total = scopedReports.length;
    const active = scopedReports.filter((r) => r.status !== 'resolved').length;
    const critical = scopedReports.filter(
      (r) => r.severity === 'critical' && r.status !== 'resolved'
    ).length;
    const inProgress = scopedReports.filter(
      (r) =>
        r.status === 'dispatched' ||
        r.status === 'field_cleared_pending_verification'
    ).length;
    const resolved = scopedReports.filter((r) => r.status === 'resolved').length;
    const cities = new Set(scopedReports.map((r) => r.city)).size;
    return { total, active, critical, inProgress, resolved, cities };
  }, [scopedReports]);

  const resetAllFilters = () => {
    setStateFilter('all');
    setCategoryFilter('all');
    setFocusFilter('all');
  };

  const getStatusStepLabel = (status: ReportStatus) => {
    if (status === 'resolved') return 'Closed via authorized verification';
    if (status === 'field_cleared_pending_verification')
      return 'Field checklist complete · Awaiting verifier sign-off';
    if (status === 'dispatched') return 'Field team assigned';
    if (status === 'triaged') return 'Prioritized by operations';
    return 'Logged in demo queue';
  };

  const getInspectorAccent = (report: HazardReport) => {
    if (report.status === 'resolved') return 'border-t-emerald-500';
    if (report.severity === 'critical') return 'border-t-[#FF6500]';
    if (report.severity === 'high') return 'border-t-[#FF9C00]';
    return 'border-t-[#0064FE]';
  };

  const hasActiveFilters =
    stateFilter !== 'all' || categoryFilter !== 'all' || focusFilter !== 'all';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA]">
            {t(
              'Pan-India Risk Intelligence & Public Safety Map · Pilot: Bhilai',
              'अखिल भारतीय जोखिम मानचित्र · पायलट: भिलाई'
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
            {t('Public Electrical Hazard Map', 'सार्वजनिक विद्युत जोखिम मानचित्र')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            {t(
              'Explore live street risks with Street, Satellite & Terrain views, visual charts, and Before & After repair proof—designed for every citizen to track easily.',
              'स्ट्रीट, सैटेलाइट और टेरेन मैप, चार्ट और पहले/बाद की मरम्मत फ़ोटो के साथ लाइव सड़क खतरे देखें।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 bg-[#F3F6FB] dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMapScope('india');
                setStateFilter('all');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                mapScope === 'india'
                  ? 'bg-white dark:bg-[#0064FE] text-[#011C4A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              All India
            </button>
            <button
              type="button"
              onClick={() => {
                setMapScope('bhilai');
                setStateFilter('all');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                mapScope === 'bhilai'
                  ? 'bg-white dark:bg-[#0064FE] text-[#011C4A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              Bhilai Pilot
            </button>
          </div>

          <div className="inline-flex items-center p-1 bg-[#F3F6FB] dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-white dark:bg-[#0064FE] text-[#011C4A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Map &amp; Charts</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-[#0064FE] text-[#011C4A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>List Cards</span>
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#011C4A] dark:text-slate-200 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] hover:border-[#0064FE] rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openAlertBox()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#FF6500] dark:text-[#FF9C00] bg-orange-50/90 dark:bg-[#261206]/80 border border-[#FF6500]/40 hover:border-[#FF6500] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Area Alerts{unreadCount > 0 ? ` (${unreadCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/report')}
            className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            + Report Hazard
          </button>
        </div>
      </div>

      {/* 6 Clickable KPI Filter Cards (Inspired by Sentinella Top Row) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <button
          type="button"
          onClick={() => setFocusFilter('all')}
          className={`text-left p-4 rounded-2xl border border-t-4 border-t-[#011C4A] dark:border-t-[#60A5FA] transition-all cursor-pointer ${
            focusFilter === 'all'
              ? 'bg-gradient-to-br from-blue-50/90 to-white dark:from-[#0A2252] dark:to-[#071636] border-[#0064FE] shadow-sm'
              : 'bg-white dark:bg-[#071636] border-slate-200 dark:border-[#1E3A73]/80 hover:border-[#0064FE]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span>Total Reports</span>
            <Activity className="w-3.5 h-3.5 text-[#0064FE] dark:text-[#60A5FA]" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#011C4A] dark:text-white tabular-nums">
            {kpiStats.total}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
            Click to show all
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setFocusFilter(focusFilter === 'active' ? 'all' : 'active')
          }
          className={`text-left p-4 rounded-2xl border border-t-4 border-t-[#FF6500] transition-all cursor-pointer ${
            focusFilter === 'active'
              ? 'bg-gradient-to-br from-orange-50/90 to-white dark:from-[#261206]/85 dark:to-[#071636] border-[#FF6500] shadow-sm'
              : 'bg-white dark:bg-[#071636] border-slate-200 dark:border-[#1E3A73]/80 hover:border-[#FF6500]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#9A3412] dark:text-orange-200">
            <span>Active Hazards</span>
            <ShieldAlert className="w-3.5 h-3.5 text-[#FF6500]" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#FF6500] dark:text-[#FF9C00] tabular-nums">
            {kpiStats.active}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
            Click to filter map
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setFocusFilter(focusFilter === 'critical' ? 'all' : 'critical')
          }
          className={`text-left p-4 rounded-2xl border border-t-4 border-t-[#FF9C00] transition-all cursor-pointer ${
            focusFilter === 'critical'
              ? 'bg-gradient-to-br from-amber-50/90 to-white dark:from-[#261906]/80 dark:to-[#071636] border-[#FF9C00] shadow-sm'
              : 'bg-white dark:bg-[#071636] border-slate-200 dark:border-[#1E3A73]/80 hover:border-[#FF9C00]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#92400E] dark:text-amber-200">
            <span>Urgent Danger</span>
            <AlertTriangle className="w-3.5 h-3.5 text-[#FF9C00]" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#D97706] dark:text-[#FF9C00] tabular-nums">
            {kpiStats.critical}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
            Click to filter map
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setFocusFilter(focusFilter === 'in_progress' ? 'all' : 'in_progress')
          }
          className={`text-left p-4 rounded-2xl border border-t-4 border-t-[#0064FE] transition-all cursor-pointer ${
            focusFilter === 'in_progress'
              ? 'bg-gradient-to-br from-blue-50/90 to-white dark:from-[#0A2252] dark:to-[#071636] border-[#0064FE] shadow-sm'
              : 'bg-white dark:bg-[#071636] border-slate-200 dark:border-[#1E3A73]/80 hover:border-[#0064FE]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#011C4A] dark:text-blue-200">
            <span>Crew Fixing</span>
            <Wrench className="w-3.5 h-3.5 text-[#0064FE] dark:text-[#60A5FA]" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#0064FE] dark:text-[#60A5FA] tabular-nums">
            {kpiStats.inProgress}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
            Click to filter map
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setFocusFilter(focusFilter === 'resolved' ? 'all' : 'resolved')
          }
          className={`text-left p-4 rounded-2xl border border-t-4 border-t-emerald-500 transition-all cursor-pointer ${
            focusFilter === 'resolved'
              ? 'bg-gradient-to-br from-emerald-50/90 to-white dark:from-emerald-950/40 dark:to-[#071636] border-emerald-500 shadow-sm'
              : 'bg-white dark:bg-[#071636] border-slate-200 dark:border-[#1E3A73]/80 hover:border-emerald-500/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
            <span>Safely Solved</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {kpiStats.resolved}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
            Click to filter map
          </div>
        </button>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] bg-white dark:bg-[#071636]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span>Cities Covered</span>
            <MapPin className="w-3.5 h-3.5 text-[#0064FE] dark:text-[#60A5FA]" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#011C4A] dark:text-white tabular-nums">
            {kpiStats.cities}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
            {mapScope === 'bhilai' ? 'Bhilai zones active' : 'Pan-India demo pins'}
          </div>
        </div>
      </div>

      {/* Weather-Linked Monsoon & Waterlogging Warning Banner */}
      {weather && (
        <div
          className={`rounded-2xl border p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${
            weather.riskLevel === 'high'
              ? 'bg-orange-50/90 dark:bg-[#281306]/75 border-[#FF6500]/50 text-[#9A3412] dark:text-orange-100'
              : weather.riskLevel === 'elevated'
                ? 'bg-amber-50/85 dark:bg-[#261906]/70 border-[#FF9C00]/50 text-amber-900 dark:text-amber-100'
                : 'bg-blue-50/80 dark:bg-[#071636] border-blue-200/80 dark:border-[#1E3A73] text-[#011C4A] dark:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CloudRain className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA] shrink-0" />
            <span>
              <strong>{t('Live Weather & Waterlogging Watch:', 'लाइव मौसम और जलभराव चेतावनी:')}</strong>{' '}
              {lang === 'hi' ? weather.advisoryHi : weather.advisoryEn}
            </span>
          </div>
          <span className="font-mono font-semibold tabular-nums text-[11px]">
            {weather.temperatureC ?? '--'}°C · {t('Rain:', 'बारिश:')} {weather.currentRainMm}mm ({weather.maxRainProbabilityPct}%)
          </span>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="bg-gradient-to-r from-[#F3F6FB] to-white dark:from-[#071636] dark:to-[#041029] border border-slate-200 dark:border-[#1E3A73]/80 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {mapScope === 'india' && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="map-state-filter"
                className="text-xs font-semibold text-[#011C4A] dark:text-slate-200"
              >
                {t('State:', 'राज्य:')}
              </label>
              <select
                id="map-state-filter"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-xs font-medium text-[#011C4A] dark:text-slate-100"
              >
                <option value="all">{t('All States / UTs', 'सभी राज्य / केंद्र शासित')}</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <label
              htmlFor="map-cat-filter"
              className="text-xs font-semibold text-[#011C4A] dark:text-slate-200"
            >
              {t('Problem Type:', 'समस्या प्रकार:')}
            </label>
            <select
              id="map-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | HazardCategory)}
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-xs font-medium text-[#011C4A] dark:text-slate-100"
            >
              <option value="all">{t('All 5 Hazard Categories', 'सभी 5 खतरे श्रेणियां')}</option>
              {Object.values(HAZARD_CATEGORIES).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {lang === 'hi' ? cat.labelHi : cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="map-cluster-radius"
              className="text-xs font-semibold text-[#011C4A] dark:text-slate-200"
            >
              {t('Cluster Radius:', 'क्लस्टर दूरी:')}
            </label>
            <select
              id="map-cluster-radius"
              value={duplicateRadiusMeters}
              onChange={(e) => setDuplicateRadiusMeters(Number(e.target.value))}
              className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] font-mono text-xs font-semibold text-[#011C4A] dark:text-slate-100"
            >
              <option value={100}>100m</option>
              <option value={250}>250m</option>
              <option value={350}>350m</option>
              <option value={500}>500m</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap items-center p-1 bg-white dark:bg-[#020B1E] border border-slate-200 dark:border-[#1E3A73] rounded-lg">
            {(
              [
                ['all', t('All', 'सभी')],
                ['active', t('Open', 'खुला')],
                ['in_progress', t('Fixing', 'मरम्मत')],
                ['resolved', t('Solved', 'समाधान')],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFocusFilter(key)}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  focusFilter === key
                    ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            {t(
              `Showing ${filteredReports.length} of ${reports.length} incidents`,
              `${reports.length} में से ${filteredReports.length} घटनाएँ`
            )}
          </span>
        </div>
      </div>

      {viewMode === 'map' ? (
        <>
          {/* Main Territorial Dashboard Split (Matching Reference Screenshot) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Real Interactive Leaflet OpenStreetMap (Street / Satellite / Terrain + Heatmap) */}
            <div className="lg:col-span-7">
              <LeafletHazardMap
                reports={filteredReports}
                scope={mapScope}
                selectedReportId={selectedReport?.id}
                onSelectReport={(rep) => setSelectedId(rep.id)}
                onTrackReport={(code) => navigate('/track', { trackingCode: code })}
                heightClass="h-[460px] sm:h-[520px] lg:h-[550px]"
              />
            </div>

            {/* Right: 2x2 Visual Intelligence Cards (Ranking + Donut + Bar Graph + Top Risks) */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-4">
              <AreaHotspotRankingCard
                reports={filteredReports}
                onSelectArea={(sample) => setSelectedId(sample.id)}
              />
              <ResolutionDonutCard
                reports={scopedReports}
                onSelectFocus={(focus) => setFocusFilter(focus)}
              />
              <HazardCategoryGroupedBarCard
                reports={scopedReports}
                selectedCategory={categoryFilter}
                onSelectCategory={(cat) => setCategoryFilter(cat)}
              />
              <PredominantRisksCard
                reports={scopedReports}
                selectedCategory={categoryFilter}
                onSelectCategory={(cat) => setCategoryFilter(cat)}
              />
            </div>
          </div>

          {/* Selected Incident Inspector Card (Easy Citizen Readout + Before/After Photos) */}
          {selectedReport && (
            <div
              className={`bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 ${getInspectorAccent(
                selectedReport
              )} rounded-2xl p-5 sm:p-6 shadow-xs`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="font-mono text-sm font-bold text-[#011C4A] dark:text-white tabular-nums">
                      {selectedReport.trackingCode}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <SeverityLabel severity={selectedReport.severity} />
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <ReportStatusLabel status={selectedReport.status} />
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0064FE] to-[#011C4A] text-white flex items-center justify-center shrink-0">
                      <CategoryIcon category={selectedReport.category} className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-[#011C4A] dark:text-white">
                        {HAZARD_CATEGORIES[selectedReport.category].label}
                      </h2>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {selectedReport.city}, {selectedReport.state}
                        {selectedReport.pinCode ? ` · PIN ${selectedReport.pinCode}` : ''} ·{' '}
                        {selectedReport.zone}
                        {selectedReport.categoryVerifiedBySolver
                          ? ' · Category confirmed by solver'
                          : ''}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-[#011C4A] dark:text-white">
                      {selectedReport.landmark}:
                    </strong>{' '}
                    {selectedReport.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3">
                      {selectedReport.estimatedResolutionTime && (
                        <>
                          <span className="inline-flex items-center gap-1 text-[#0064FE] dark:text-[#60A5FA] font-bold tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            ETA: {selectedReport.estimatedResolutionTime}
                          </span>
                          <span>·</span>
                        </>
                      )}
                      <span className="inline-flex items-center gap-1 text-[#0064FE] dark:text-[#60A5FA] font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Citizen PII Masked
                      </span>
                      <span>·</span>
                      <span>{getStatusStepLabel(selectedReport.status)}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        Updated {formatIstTimestamp(selectedReport.updatedAt)}
                      </span>
                      {selectedReport.duplicateConfirmations ? (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {1 + selectedReport.duplicateConfirmations} citizen sightings
                          </span>
                        </>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        navigate('/track', {
                          trackingCode: selectedReport.trackingCode,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>
                        {selectedReport.beforePhoto && selectedReport.afterPhoto
                          ? 'Compare Before & After'
                          : 'Track Full Timeline'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Before / After Preview Strip */}
                <div className="lg:col-span-5">
                  {selectedReport.beforePhoto || selectedReport.afterPhoto ? (
                    <div className="grid grid-cols-2 gap-3">
                      {selectedReport.beforePhoto && (
                        <div className="rounded-xl border border-orange-200 dark:border-[#FF6500]/40 overflow-hidden bg-[#F3F6FB] dark:bg-[#041029]">
                          <div className="px-2.5 py-1 text-[10px] font-bold text-[#FF6500] dark:text-[#FF9C00] border-b border-orange-200/80 dark:border-[#FF6500]/30">
                            Before (Problem)
                          </div>
                          <img
                            src={selectedReport.beforePhoto.dataUrl}
                            alt="Before hazard thumbnail"
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[4/3] object-cover"
                          />
                        </div>
                      )}
                      {selectedReport.afterPhoto && (
                        <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/40 overflow-hidden bg-[#F3F6FB] dark:bg-[#041029]">
                          <div className="px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border-b border-emerald-200/80 dark:border-emerald-500/30">
                            After (Solved)
                          </div>
                          <img
                            src={selectedReport.afterPhoto.dataUrl}
                            alt="After solved thumbnail"
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[4/3] object-cover"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-5 rounded-xl bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-center space-y-1.5">
                      <div className="text-xs font-bold text-[#011C4A] dark:text-white">
                        Stay {HAZARD_CATEGORIES[selectedReport.category].safeDistanceMeters}m+ Away
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {HAZARD_CATEGORIES[selectedReport.category].immediateAdvice}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Venn Diagram + Easy 3-Stage Citizen Solution Flow */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ProblemSolutionVennCard
              reports={scopedReports}
              onSelectFocus={(focus) => setFocusFilter(focus)}
            />
            <ReportToSolutionFlowCard
              reports={scopedReports}
              onReportNew={() => navigate('/report')}
            />
          </div>
        </>
      ) : (
        /* List Cards View */
        <div className="space-y-4">
          {filteredReports.length === 0 ? (
            <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#011C4A] dark:text-white">
                No incidents match the current filters.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredReports.map((report) => (
                <div
                  key={report.id}
                  className={`bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 ${getInspectorAccent(
                    report
                  )} rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:shadow-md transition-all`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#011C4A] dark:text-white tabular-nums">
                        {report.trackingCode}
                      </span>
                      <div className="flex items-center gap-2">
                        <SeverityLabel severity={report.severity} />
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <ReportStatusLabel status={report.status} />
                      </div>
                    </div>
                    <h2 className="text-base font-bold text-[#011C4A] dark:text-white flex items-center gap-2">
                      <CategoryIcon
                        category={report.category}
                        className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA] shrink-0"
                      />
                      <span>
                        {HAZARD_CATEGORIES[report.category].label} — {report.city},{' '}
                        {report.state}
                      </span>
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {report.zone} · {report.landmark}
                    </p>
                    {(report.duplicateConfirmations ?? 0) > 0 && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF6500] dark:text-[#FF9C00]">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {1 + (report.duplicateConfirmations ?? 0)}{' '}
                          {t('logon ne report kiya', 'लोगों ने रिपोर्ट किया')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200/80 dark:border-[#1E3A73]/60 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {getStatusStepLabel(report.status)}
                      {report.estimatedResolutionTime
                        ? ` · ETA: ${report.estimatedResolutionTime}`
                        : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(report.id);
                          setViewMode('map');
                        }}
                        className="px-3 py-2 text-xs font-semibold text-[#011C4A] dark:text-slate-200 bg-[#F3F6FB] dark:bg-[#041029] hover:bg-slate-200/70 dark:hover:bg-[#0C204C] rounded-xl transition-colors cursor-pointer"
                      >
                        Show on Map
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          navigate('/track', { trackingCode: report.trackingCode })
                        }
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Track &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
