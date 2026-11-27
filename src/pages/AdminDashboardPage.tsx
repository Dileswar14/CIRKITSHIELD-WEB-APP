import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  CloudRain,
  Download,
  FileUp,
  Lock,
  LogOut,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import {
  CategoryBarChart,
  IncidentFrequencyChart,
  StatusVennDiagram,
} from '../components/AdminAnalyticsCharts';
import { BeforeAfterGallery } from '../components/BeforeAfterGallery';
import { QrAssetModal } from '../components/QrAssetModal';
import {
  CategoryIcon,
  formatIstTimestamp,
} from '../components/StatusText';
import { DEMO_FIELD_TEAMS, ETA_PRESETS, HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useAuth, UserRole } from '../services/authContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import {
  buildRepeatFaultAssets,
  exportReportsToCsv,
  getSlaStatus,
  suggestUnitForZone,
} from '../services/slaAndExport';
import {
  HazardCategory,
  HazardSeverity,
  ReportStatus,
  WeatherRiskForecast,
} from '../types/hazard';

function OpsStatusLabel({ status }: { status: ReportStatus }) {
  switch (status) {
    case 'submitted':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D97706] dark:text-[#FF9C00]">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-[#FF9C00]"
            aria-hidden="true"
          />
          Submitted
        </span>
      );
    case 'triaged':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0064FE] dark:text-[#60A5FA]">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#0064FE] dark:bg-[#60A5FA]"
            aria-hidden="true"
          />
          Triaged
        </span>
      );
    case 'dispatched':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0064FE] dark:text-[#60A5FA]">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#0064FE] dark:bg-[#60A5FA]"
            aria-hidden="true"
          />
          Dispatched
        </span>
      );
    case 'field_cleared_pending_verification':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FF6500]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF6500]" aria-hidden="true" />
          Verify Pending
        </span>
      );
    case 'resolved':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
          <span
            className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
            aria-hidden="true"
          />
          Verified &amp; Resolved
        </span>
      );
  }
}

export function AdminDashboardPage() {
  const { navigate } = useRouter();
  const { session, logout, assignUserRole } = useAuth();
  const { lang, t } = useLanguage();
  const {
    reports,
    cloudConnected,
    cloudReportCount,
    syncBaselineToCloud,
    duplicateRadiusMeters,
    setDuplicateRadiusMeters,
    triageAndDispatch,
    authorizeResolution,
    resetDemoReports,
  } = useReports();

  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | HazardCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(reports[0]?.id ?? '');

  // Weather & Operational Tools State
  const [weather, setWeather] = useState<WeatherRiskForecast | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);

  // RBAC Staff Role Manager State
  const [roleTargetUid, setRoleTargetUid] = useState('');
  const [roleValue, setRoleValue] = useState<UserRole>('field_team');
  const [roleDisplayName, setRoleDisplayName] = useState('');
  const [roleUnitId, setRoleUnitId] = useState('unit-alpha');
  const [roleBadgeId, setRoleBadgeId] = useState('');
  const [roleNotice, setRoleNotice] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    fetch('/api/weather?lat=21.1938&lng=81.3509&city=Bhilai')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WeatherRiskForecast | null) => {
        if (active && data) setWeather(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Triage form state
  const [triageCategory, setTriageCategory] = useState<HazardCategory>(
    reports[0]?.category ?? 'broken_wire'
  );
  const [triageSeverity, setTriageSeverity] = useState<HazardSeverity>('high');
  const [assignTeamId, setAssignTeamId] = useState<string>('unit-alpha');
  const [triageEta, setTriageEta] = useState<string>(
    reports[0]?.estimatedResolutionTime ?? '1–2 hours'
  );
  const [triageNote, setTriageNote] = useState('');

  // Authorized Verification state
  const [verifierName, setVerifierName] = useState(
    session.displayName || 'A. Verma (Supervisor)'
  );
  const [verifierBadgeId, setVerifierBadgeId] = useState(
    session.badgeId || 'VER-BHL-004'
  );
  const [verificationNotes, setVerificationNotes] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const repeatAssets = useMemo(() => buildRepeatFaultAssets(reports), [reports]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.trackingCode.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.state.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q) ||
        r.landmark.toLowerCase().includes(q)
      );
    });
  }, [reports, statusFilter, categoryFilter, searchQuery]);

  const activeReport =
    reports.find((r) => r.id === selectedId) ?? filtered[0] ?? reports[0];

  const handleSelectReport = (reportId: string) => {
    setSelectedId(reportId);
    setFeedback(null);
    const target = reports.find((r) => r.id === reportId);
    if (target) {
      setTriageCategory(target.category);
      setTriageSeverity(target.severity);
      setAssignTeamId(target.assignedTeamId ?? 'unit-alpha');
      setTriageEta(target.estimatedResolutionTime ?? '1–2 hours');
    }
  };

  const handleTriageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;
    triageAndDispatch(
      activeReport.id,
      triageSeverity,
      assignTeamId,
      session.role === 'admin' ? session.displayName : 'Demo Coordinator (Preview)',
      triageNote,
      {
        category: triageCategory,
        estimatedResolutionTime: triageEta,
        solverAdvisoryNote: triageNote,
      }
    );
    setTriageNote('');
    setFeedback({
      type: 'success',
      message: `Confirmed category (${HAZARD_CATEGORIES[triageCategory].shortLabel}), shared ETA (~${triageEta}) in ${activeReport.city} Alert Box, and updated ${activeReport.trackingCode}.`,
    });
  };

  const handleAuthorizeResolve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;
    const res = authorizeResolution(
      activeReport.id,
      verifierName,
      verifierBadgeId,
      verificationNotes
    );
    if (res.ok) {
      setVerificationNotes('');
      setFeedback({
        type: 'success',
        message: `${activeReport.trackingCode} verified and marked resolved.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.reason,
      });
    }
  };

  const total = Math.max(1, reports.length);
  const counts = {
    submitted: reports.filter((r) => r.status === 'submitted').length,
    triaged: reports.filter((r) => r.status === 'triaged').length,
    dispatched: reports.filter((r) => r.status === 'dispatched').length,
    pendingVerify: reports.filter(
      (r) => r.status === 'field_cleared_pending_verification'
    ).length,
    resolved: reports.filter((r) => r.status === 'resolved').length,
    criticalOpen: reports.filter(
      (r) => r.severity === 'critical' && r.status !== 'resolved'
    ).length,
  };

  const pct = {
    submitted: Math.max(10, Math.round((counts.submitted / total) * 100)),
    dispatched: Math.max(15, Math.round(((counts.dispatched + counts.triaged) / total) * 100)),
    pendingVerify: Math.max(10, Math.round((counts.pendingVerify / total) * 100)),
    resolved: Math.max(10, Math.round((counts.resolved / total) * 100)),
  };

  return (
    <div className="bg-[#F3F6FB] dark:bg-[#020B1E] text-[#011C4A] dark:text-white min-h-[calc(100vh-64px)] py-8 transition-colors">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-6">
        {/* Top Command Header */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#0064FE] dark:text-[#60A5FA]">
              <span>
                {t(
                  'CIRKITSHIELD Operations Console · Live Firestore & RBAC',
                  'CIRKITSHIELD ऑपरेशंस कंसोल · लाइव डेटाबेस और RBAC'
                )}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  cloudConnected
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    cloudConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {cloudConnected ? `${cloudReportCount} cloud docs` : 'Local cache'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
              {t('Welcome to Operations,', 'ऑपरेशंस में स्वागत है,')}{' '}
              <span className="text-slate-500 dark:text-slate-300 font-normal">
                {session.displayName}
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-xl shadow-xs dark:shadow-none">
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#011C4A] dark:bg-[#0064FE] text-white cursor-pointer"
              >
                {t('Admin Overview', 'एडमिन ओवरव्यू')}
              </button>
              <button
                type="button"
                onClick={() => navigate('/team')}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white cursor-pointer"
              >
                {t('Field Team', 'फील्ड टीम')}
              </button>
            </div>

            <button
              type="button"
              disabled={syncingCloud}
              onClick={async () => {
                setSyncingCloud(true);
                const synced = await syncBaselineToCloud();
                setSyncingCloud(false);
                setFeedback({
                  type: 'success',
                  message:
                    synced > 0
                      ? `Synced ${synced} baseline hazard record(s) to Firestore.`
                      : 'Cloud database already includes the baseline dataset.',
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#1E3A73]/70 bg-white dark:bg-[#071636] text-[#011C4A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0B1F48] cursor-pointer disabled:opacity-60"
            >
              <FileUp className="w-3.5 h-3.5 text-[#0064FE]" aria-hidden="true" />
              <span>{syncingCloud ? 'Syncing...' : 'Sync Baseline to Cloud DB'}</span>
            </button>

            <button
              type="button"
              onClick={() => exportReportsToCsv(reports)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#1E3A73]/70 bg-white dark:bg-[#071636] text-[#011C4A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0B1F48] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#1E3A73]/70 bg-white dark:bg-[#071636] text-[#011C4A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0B1F48] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#1E3A73]/70 bg-white dark:bg-[#071636] text-[#011C4A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0B1F48] cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#FF9C00]" aria-hidden="true" />
              <span>QR Stickers</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetDemoReports();
                setStatusFilter('all');
                setCategoryFilter('all');
                setFeedback({
                  type: 'success',
                  message: 'Local dataset restored to initial baseline.',
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#1E3A73]/70 bg-white dark:bg-[#071636] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0B1F48] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Local</span>
            </button>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#011C4A] dark:bg-[#0B1F48] text-white text-xs">
              <span className="font-mono uppercase text-[#FF9C00]">
                {session.role}
              </span>
              <span className="text-slate-300 hidden sm:inline">
                {session.badgeId || 'STAFF'}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="p-1 rounded-md hover:bg-white/10 text-slate-200 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Live Weather Monsoon Electrical Risk Banner */}
        {weather && (
          <div
            className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
              weather.riskLevel === 'high'
                ? 'bg-orange-50 dark:bg-[#FF6500]/15 border-orange-200 dark:border-[#FF6500]/40 text-[#9A3412] dark:text-orange-200'
                : weather.riskLevel === 'elevated'
                  ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
                  : 'bg-white dark:bg-[#071636] border-slate-200 dark:border-[#1E3A73]/70 text-slate-700 dark:text-slate-200'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <CloudRain className="w-4 h-4 text-[#0064FE] shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <span className="font-semibold">
                  {weather.city} Monsoon &amp; Waterlogging Risk:{' '}
                  <span className="uppercase">{weather.riskLevel}</span>
                </span>{' '}
                — {lang === 'hi' ? weather.advisoryHi : weather.advisoryEn}
              </div>
            </div>
            <div className="font-mono text-[11px] shrink-0 tabular-nums opacity-85">
              {weather.temperatureC !== null ? `${weather.temperatureC}°C · ` : ''}
              Rain prob: {weather.maxRainProbabilityPct}% · Wind: {weather.windSpeedKmh} km/h
            </div>
          </div>
        )}

        {/* Row 1: Logo-Matched Segmented Allocation Bar + Large KPI Counters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white dark:bg-[#061533] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 shadow-xs dark:shadow-none">
          {/* Logo-Matched Horizontal Segmented Allocation Strips */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <div className="text-xs text-slate-500 dark:text-slate-300">New Intake</div>
              <div className="h-9 rounded-lg bg-[#FF9C00] text-[#011C4A] px-3 flex items-center text-xs font-mono font-bold tabular-nums">
                {pct.submitted}%
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs text-slate-500 dark:text-slate-300">Dispatched</div>
              <div className="h-9 rounded-lg bg-[#0064FE] text-white px-3 flex items-center text-xs font-mono font-bold tabular-nums">
                {pct.dispatched}%
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs text-slate-500 dark:text-slate-300">Verify Queue</div>
              <div className="h-9 rounded-lg bg-[#FF6500] text-white px-3 flex items-center text-xs font-mono font-bold tabular-nums">
                {pct.pendingVerify}%
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs text-slate-500 dark:text-slate-300">Resolved</div>
              <div className="h-9 rounded-lg bg-[#011C4A] dark:bg-[#0D2558] border border-[#011C4A] dark:border-[#3B82F6]/45 text-white px-3 flex items-center text-xs font-mono font-bold tabular-nums">
                {pct.resolved}%
              </div>
            </div>
          </div>

          {/* Large Tabular KPI Counters */}
          <div className="lg:col-span-5 grid grid-cols-3 gap-4 pt-2 lg:pt-0 lg:border-l lg:border-slate-200 dark:lg:border-[#1E3A73]/70 lg:pl-6">
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#FF6500] dark:text-[#FF9C00] tabular-nums">
                {counts.criticalOpen}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                Critical open
              </div>
            </div>
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#0064FE] dark:text-[#60A5FA] tabular-nums">
                {counts.pendingVerify}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                Pending verify
              </div>
            </div>
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#011C4A] dark:text-white tabular-nums">
                {counts.resolved}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                Verified solved
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Summary Stack + Incident Frequency Wave Chart + Electric Blue Privacy/Priority Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Summary + Smooth Line Chart */}
          <div className="lg:col-span-9 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-6 shadow-xs dark:shadow-none">
            {/* Summary List */}
            <div className="md:col-span-4 space-y-3 md:border-r md:border-slate-200 dark:md:border-[#1E3A73]/70 md:pr-5">
              <h2 className="text-base font-semibold text-[#011C4A] dark:text-white">
                Summary
              </h2>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter('submitted')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F3F6FB] dark:bg-[#0B1F48] hover:bg-slate-200/70 dark:hover:bg-[#102A60] border border-slate-200/80 dark:border-[#1E3A73]/60 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#011C4A] dark:text-slate-100">
                    <span className="w-2 h-2 rounded-full bg-[#FF9C00]" />
                    Needs Triage
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-xs font-mono font-semibold text-[#011C4A] dark:text-white tabular-nums">
                    {counts.submitted}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatusFilter('dispatched')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F3F6FB] dark:bg-[#0B1F48] hover:bg-slate-200/70 dark:hover:bg-[#102A60] border border-slate-200/80 dark:border-[#1E3A73]/60 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#011C4A] dark:text-slate-100">
                    <span className="w-2 h-2 rounded-full bg-[#0064FE]" />
                    Dispatched
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-xs font-mono font-semibold text-[#011C4A] dark:text-white tabular-nums">
                    {counts.dispatched + counts.triaged}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatusFilter('field_cleared_pending_verification')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F3F6FB] dark:bg-[#0B1F48] hover:bg-slate-200/70 dark:hover:bg-[#102A60] border border-slate-200/80 dark:border-[#1E3A73]/60 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#011C4A] dark:text-slate-100">
                    <span className="w-2 h-2 rounded-full bg-[#FF6500]" />
                    Verify Queue
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-xs font-mono font-semibold text-[#011C4A] dark:text-white tabular-nums">
                    {counts.pendingVerify}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatusFilter('resolved')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F3F6FB] dark:bg-[#0B1F48] hover:bg-slate-200/70 dark:hover:bg-[#102A60] border border-slate-200/80 dark:border-[#1E3A73]/60 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#011C4A] dark:text-slate-100">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                    Verified Solved
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-xs font-mono font-semibold text-[#011C4A] dark:text-white tabular-nums">
                    {counts.resolved}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                Reports remain open until field clearance and authorized verification are
                completed.
              </p>
            </div>

            {/* Smooth Line Chart */}
            <div className="md:col-span-8">
              <IncidentFrequencyChart />
            </div>
          </div>

          {/* Right Vibrant Electric Blue Card */}
          <div className="lg:col-span-3 bg-[#0064FE] rounded-2xl p-5 flex flex-col justify-between text-white relative overflow-hidden">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">
                  Safety &amp; Privacy
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/about')}
                  aria-label="Learn about privacy and verification rules"
                  className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4 text-white" />
                </button>
              </div>
              <p className="text-xs text-blue-100 leading-relaxed">
                Citizen PII stays masked across every public and admin view. Closure
                requires verified field proof.
              </p>
            </div>

            {/* Layered Tilted Cards inspired by the reference design */}
            <div className="mt-6 space-y-2.5">
              <div className="bg-white text-[#011C4A] rounded-xl px-4 py-3 flex items-center justify-between shadow-sm -rotate-1">
                <span className="text-xs font-semibold">Critical Priority</span>
                <span className="w-6 h-6 rounded-full bg-[#011C4A] text-white text-xs font-mono font-bold flex items-center justify-center tabular-nums">
                  {counts.criticalOpen}
                </span>
              </div>
              <div className="bg-white/85 text-[#011C4A] rounded-xl px-4 py-3 flex items-center justify-between shadow-sm rotate-1">
                <span className="text-xs font-semibold">Citizen PII Masked</span>
                <span className="w-6 h-6 rounded-full bg-[#0064FE] text-white flex items-center justify-center">
                  <Lock className="w-3 h-3" />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Row 3: Colorful Bar Chart + Venn / Bubble Statistics Diagram */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6">
            <CategoryBarChart
              reports={reports}
              selectedCategory={categoryFilter}
              onSelectCategory={setCategoryFilter}
            />
          </div>
          <div className="lg:col-span-6">
            <StatusVennDiagram
              reports={reports}
              onSelectStatus={setStatusFilter}
            />
          </div>
        </div>

        {/* Row 4: Active Incidents Cards + Triage, Before/After Review & Verification Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Incidents Grid */}
          <div className="lg:col-span-7 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 space-y-4 shadow-xs dark:shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#011C4A] dark:text-white">
                Active &amp; Recent Incidents ({filtered.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ID, city..."
                    className="h-9 pl-8 pr-3 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-xs text-[#011C4A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | ReportStatus)
                  }
                  aria-label="Filter reports by status"
                  className="h-9 px-3 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-xs font-medium text-[#011C4A] dark:text-white"
                >
                  <option value="all">All Statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="triaged">Triaged</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="field_cleared_pending_verification">
                    Pending Verify
                  </option>
                  <option value="resolved">Verified &amp; Resolved</option>
                </select>

                <select
                  value={duplicateRadiusMeters}
                  onChange={(e) => setDuplicateRadiusMeters(Number(e.target.value))}
                  aria-label="Duplicate clustering radius"
                  title="Duplicate clustering radius"
                  className="h-9 px-2.5 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-xs font-medium text-[#011C4A] dark:text-white"
                >
                  <option value={100}>Cluster: 100m</option>
                  <option value={250}>Cluster: 250m</option>
                  <option value={350}>Cluster: 350m</option>
                  <option value={500}>Cluster: 500m</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No hazard reports match your filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filtered.map((rep) => {
                  const isSelected = activeReport?.id === rep.id;
                  const sla = getSlaStatus(rep);
                  const sightings = 1 + (rep.duplicateConfirmations ?? 0);
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => handleSelectReport(rep.id)}
                      className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#0064FE]/5 dark:bg-[#0D2558] border-[#0064FE]'
                          : 'bg-[#F3F6FB]/75 dark:bg-[#0B1F48]/70 border-slate-200 dark:border-[#1E3A73]/60 hover:border-slate-300 dark:hover:border-[#3B82F6]/60'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <OpsStatusLabel status={rep.status} />
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {rep.trackingCode}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-sm font-semibold text-[#011C4A] dark:text-white">
                          <CategoryIcon
                            category={rep.category}
                            className="w-4 h-4 text-[#FF9C00] shrink-0"
                          />
                          <span className="truncate">
                            {HAZARD_CATEGORIES[rep.category].shortLabel}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {rep.city}, {rep.state} · {rep.landmark}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold ${
                              sla.isOverdue
                                ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300'
                                : 'bg-slate-200/70 dark:bg-[#041029] text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <Timer className="w-3 h-3" />
                            {sla.label}
                          </span>
                          {sightings > 1 && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-[#FF9C00]/20 text-amber-900 dark:text-[#FF9C00] font-semibold">
                              {sightings} reports
                            </span>
                          )}
                          {rep.assetId && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-[#0064FE]/20 text-[#0064FE] dark:text-[#60A5FA] font-mono">
                              {rep.assetId}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 dark:border-[#1E3A73]/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="capitalize">
                          Severity:{' '}
                          <strong
                            className={
                              rep.severity === 'critical'
                                ? 'text-[#FF6500]'
                                : rep.severity === 'high'
                                  ? 'text-[#D97706] dark:text-[#FF9C00]'
                                  : 'text-[#011C4A] dark:text-slate-200'
                            }
                          >
                            {rep.severity}
                          </strong>
                        </span>

                        {(rep.beforePhoto || rep.afterPhoto) && (
                          <span className="inline-flex items-center gap-1 text-[#0064FE] dark:text-[#60A5FA]">
                            <Camera className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {rep.beforePhoto && rep.afterPhoto
                                ? 'Before & After'
                                : rep.beforePhoto
                                  ? 'Before Photo'
                                  : 'After Photo'}
                            </span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Action & Verification Panel */}
          <div className="lg:col-span-5 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 space-y-5 shadow-xs dark:shadow-none">
            {activeReport ? (
              <>
                <div className="pb-4 border-b border-slate-200 dark:border-[#1E3A73]/60 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-[#011C4A] dark:text-white">
                      {activeReport.trackingCode}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Lock className="w-3 h-3 text-[#0064FE] dark:text-[#60A5FA]" />
                      Citizen PII Masked
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-[#011C4A] dark:text-white">
                    {HAZARD_CATEGORIES[activeReport.category].label}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {activeReport.city}, {activeReport.state}
                    {activeReport.pinCode ? ` (PIN ${activeReport.pinCode})` : ''} ·{' '}
                    {activeReport.zone} · {activeReport.landmark}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Updated {formatIstTimestamp(activeReport.updatedAt)}
                  </p>
                </div>

                {feedback && (
                  <div
                    role="status"
                    className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                      feedback.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                        : 'bg-orange-50 dark:bg-[#FF6500]/15 border-orange-200 dark:border-[#FF6500]/40 text-[#9A3412] dark:text-orange-200'
                    }`}
                  >
                    {feedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#FF6500] shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                )}

                {/* AI Photo Triage Advisory (Admin must confirm) */}
                {activeReport.aiTriageSummary && (
                  <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-[#0B1F48] border border-blue-200 dark:border-[#1E3A73] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#0064FE] dark:text-[#60A5FA]">
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Photo Triage ({activeReport.aiTriageSummary.confidence} confidence)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!activeReport.aiTriageSummary) return;
                          setTriageCategory(activeReport.aiTriageSummary.suggestedCategory);
                          setTriageSeverity(activeReport.aiTriageSummary.suggestedSeverity);
                        }}
                        className="px-2 py-0.5 rounded bg-[#0064FE] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Apply AI Category
                      </button>
                    </div>
                    <p className="text-[#011C4A] dark:text-slate-200">
                      Suggested:{' '}
                      <strong>
                        {
                          HAZARD_CATEGORIES[
                            activeReport.aiTriageSummary.suggestedCategory
                          ].shortLabel
                        }
                      </strong>{' '}
                      ({activeReport.aiTriageSummary.suggestedSeverity})
                    </p>
                    {(activeReport.aiTriageSummary.isBlurryOrUnclear ||
                      !activeReport.aiTriageSummary.isElectricalHazard) && (
                      <p className="text-[#9A3412] dark:text-[#FF9C00] font-medium">
                        Quality Warning:{' '}
                        {activeReport.aiTriageSummary.qualityWarning ||
                          'Photo blurry or possibly non-electrical. Manual check required.'}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {lang === 'hi' && activeReport.aiTriageSummary.safetyAdviceHi
                        ? activeReport.aiTriageSummary.safetyAdviceHi
                        : activeReport.aiTriageSummary.safetyAdviceEn}
                    </p>
                  </div>
                )}

                {/* Triage, Category Verification & Estimated Time Form */}
                {activeReport.status !== 'resolved' && (
                  <form onSubmit={handleTriageSubmit} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#011C4A] dark:text-white">
                        1. Confirm Category, ETA &amp; Assign Crew
                      </h3>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                          getSlaStatus(activeReport).isOverdue
                            ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300'
                            : 'bg-slate-100 dark:bg-[#041029] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {getSlaStatus(activeReport).label}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="admin-category"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Verified Hazard Category
                      </label>
                      <select
                        id="admin-category"
                        value={triageCategory}
                        onChange={(e) =>
                          setTriageCategory(e.target.value as HazardCategory)
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] text-xs text-[#011C4A] dark:text-white bg-[#F3F6FB] dark:bg-[#041029]"
                      >
                        {Object.values(HAZARD_CATEGORIES).map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="admin-severity"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                        >
                          Priority Severity
                        </label>
                        <select
                          id="admin-severity"
                          value={triageSeverity}
                          onChange={(e) =>
                            setTriageSeverity(e.target.value as HazardSeverity)
                          }
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] text-xs text-[#011C4A] dark:text-white bg-[#F3F6FB] dark:bg-[#041029]"
                        >
                          <option value="critical">Critical</option>
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <label
                            htmlFor="admin-team"
                            className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                          >
                            Field Unit
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setAssignTeamId(suggestUnitForZone(activeReport.zone))
                            }
                            className="text-[11px] font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
                          >
                            Auto-Suggest Zone Unit
                          </button>
                        </div>
                        <select
                          id="admin-team"
                          value={assignTeamId}
                          onChange={(e) => setAssignTeamId(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] text-xs text-[#011C4A] dark:text-white bg-[#F3F6FB] dark:bg-[#041029]"
                        >
                          {DEMO_FIELD_TEAMS.map((unit) => (
                            <option key={unit.id} value={unit.id}>
                              {unit.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-eta"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Estimated Solve Time (Sent to Local Area Alert Box)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {ETA_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setTriageEta(preset)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                              triageEta === preset
                                ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white border-[#011C4A] dark:border-[#0064FE]'
                                : 'bg-[#F3F6FB] dark:bg-[#041029] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#1E3A73]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        id="admin-eta"
                        type="text"
                        value={triageEta}
                        onChange={(e) => setTriageEta(e.target.value)}
                        placeholder="e.g., 1–2 hours or 45 mins"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] text-xs text-[#011C4A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>

                    <input
                      type="text"
                      value={triageNote}
                      onChange={(e) => setTriageNote(e.target.value)}
                      placeholder="Advisory for local residents & field crew (e.g., Keep 15m away while isolating)..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] text-xs text-[#011C4A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />

                    <button
                      type="submit"
                      className="w-full h-10 text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-lg transition-colors cursor-pointer"
                    >
                      Save Category, ETA &amp; Alert Local Residents
                    </button>
                  </form>
                )}

                {/* Before & After Evidence Photos */}
                {(activeReport.beforePhoto || activeReport.afterPhoto) && (
                  <div className="pt-4 border-t border-slate-200 dark:border-[#1E3A73]/60">
                    <div className="bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-[#011C4A] dark:text-slate-100 rounded-xl p-4">
                      <BeforeAfterGallery
                        beforePhoto={activeReport.beforePhoto}
                        afterPhoto={activeReport.afterPhoto}
                        status={activeReport.status}
                        compact
                      />
                    </div>
                  </div>
                )}

                {/* Authorized Verification Gate */}
                <div className="pt-4 border-t border-slate-200 dark:border-[#1E3A73]/60 space-y-3">
                  <h3 className="text-sm font-semibold text-[#011C4A] dark:text-white inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA]" />
                    <span>2. Authorized Resolution Verification</span>
                  </h3>

                  {activeReport.status === 'resolved' &&
                  activeReport.verificationRecord ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
                      <div className="font-semibold text-[#011C4A] dark:text-white">
                        Verified &amp; Closed by{' '}
                        {activeReport.verificationRecord.verifierName}
                      </div>
                      <div className="font-mono">
                        Badge ID: {activeReport.verificationRecord.verifierBadgeId}
                      </div>
                      <div>
                        Notes: {activeReport.verificationRecord.verificationNotes}
                      </div>
                    </div>
                  ) : activeReport.status !== 'field_cleared_pending_verification' ? (
                    <div className="p-3.5 rounded-xl bg-[#F3F6FB] dark:bg-[#0B1F48] border border-slate-200 dark:border-[#1E3A73]/60 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                      <p>
                        <strong className="text-[#011C4A] dark:text-white">
                          Verification locked:
                        </strong>{' '}
                        Reports cannot be marked resolved until a Field Team submits
                        their 4-point safety checklist and After photo.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('/team')}
                        className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        Open Field Team Dashboard to submit clearance &rarr;
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleAuthorizeResolve} className="space-y-3">
                      <div className="p-3 rounded-xl bg-[#F3F6FB] dark:bg-[#0B1F48] border border-slate-200 dark:border-[#1E3A73]/60 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        <div className="font-semibold text-[#011C4A] dark:text-white">
                          Field Clearance Notes Received:
                        </div>
                        <p>{activeReport.fieldNotes || 'Safety checklist completed.'}</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={verifierName}
                          onChange={(e) => setVerifierName(e.target.value)}
                          placeholder="Authorized Verifier Name"
                          required
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] text-xs text-[#011C4A] dark:text-white"
                        />
                        <input
                          type="text"
                          value={verifierBadgeId}
                          onChange={(e) => setVerifierBadgeId(e.target.value)}
                          placeholder="Verifier ID (e.g. VER-BHL-004)"
                          required
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] font-mono text-xs text-[#011C4A] dark:text-white"
                        />
                      </div>

                      <textarea
                        rows={2}
                        value={verificationNotes}
                        onChange={(e) => setVerificationNotes(e.target.value)}
                        placeholder="Verification confirmation notes..."
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] text-xs text-[#011C4A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />

                      <button
                        type="submit"
                        className="w-full h-10 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
                      >
                        Authorize &amp; Mark Resolved
                      </button>
                    </form>
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Select a report to inspect.
              </p>
            )}
          </div>
        </div>

        {/* Row 5: Repeat-Fault Assets Analytics & RBAC Staff Role Manager */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Repeat-Fault Assets & Hotspots */}
          <div className="lg:col-span-6 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 space-y-4 shadow-xs dark:shadow-none">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#011C4A] dark:text-white">
                  Repeat-Fault Assets &amp; Monsoon Hotspots
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tracks poles, feeders, and zones with recurring electrical complaints.
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportReportsToCsv(reports)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73] text-[11px] font-semibold text-[#011C4A] dark:text-white cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E3A73]/70 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Asset ID</th>
                    <th className="py-2 pr-3 font-medium">Zone / City</th>
                    <th className="py-2 pr-3 font-medium text-right">Sightings</th>
                    <th className="py-2 font-medium text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E3A73]/40">
                  {repeatAssets.map((item) => (
                    <tr key={`${item.assetId}-${item.zone}`}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#0064FE] dark:text-[#60A5FA]">
                        {item.assetId}
                      </td>
                      <td className="py-2.5 pr-3 text-[#011C4A] dark:text-slate-200">
                        <div className="font-medium truncate max-w-[200px]">
                          {item.zone}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.city}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums">
                        {item.faultCount}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold tabular-nums text-[#FF6500]">
                        {item.openCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* RBAC Staff Role Manager */}
          <div className="lg:col-span-6 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/70 rounded-2xl p-5 space-y-4 shadow-xs dark:shadow-none">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#0064FE]/10 dark:bg-[#0064FE]/20 text-[#0064FE] dark:text-[#60A5FA] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#011C4A] dark:text-white">
                  Staff RBAC Access Manager
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Assign verified Firebase users to Field Team, Verifier, or Admin roles.
                </p>
              </div>
            </div>

            {session.uid && (
              <div className="p-2.5 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 text-[11px] flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Your Auth UID:</span>
                <code className="font-mono text-[#011C4A] dark:text-[#60A5FA] select-all">
                  {session.uid}
                </code>
              </div>
            )}

            {session.role === 'admin' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const result = await assignUserRole(
                    roleTargetUid,
                    roleValue,
                    roleDisplayName,
                    roleUnitId,
                    roleBadgeId
                  );
                  setRoleNotice(result);
                  if (result.ok) {
                    setRoleTargetUid('');
                    setRoleDisplayName('');
                    setRoleBadgeId('');
                  }
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={roleTargetUid}
                    onChange={(e) => setRoleTargetUid(e.target.value)}
                    placeholder="Target Firebase User UID"
                    required
                    className="h-9 px-3 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-300 dark:border-[#1E3A73] font-mono text-xs text-[#011C4A] dark:text-white"
                  />
                  <select
                    value={roleValue}
                    onChange={(e) => setRoleValue(e.target.value as UserRole)}
                    aria-label="Target staff role"
                    className="h-9 px-3 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-300 dark:border-[#1E3A73] text-xs font-medium text-[#011C4A] dark:text-white"
                  >
                    <option value="citizen">Citizen (Standard)</option>
                    <option value="field_team">Field Team Crew</option>
                    <option value="verifier">Authorized Verifier</option>
                    <option value="admin">Operations Admin</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={roleDisplayName}
                    onChange={(e) => setRoleDisplayName(e.target.value)}
                    placeholder="Staff Display Name"
                    className="h-9 px-3 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-300 dark:border-[#1E3A73] text-xs text-[#011C4A] dark:text-white"
                  />
                  <select
                    value={roleUnitId}
                    onChange={(e) => setRoleUnitId(e.target.value)}
                    aria-label="Assigned unit"
                    className="h-9 px-3 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-300 dark:border-[#1E3A73] text-xs text-[#011C4A] dark:text-white"
                  >
                    {DEMO_FIELD_TEAMS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={roleBadgeId}
                    onChange={(e) => setRoleBadgeId(e.target.value)}
                    placeholder="Badge ID (optional)"
                    className="h-9 px-3 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-300 dark:border-[#1E3A73] font-mono text-xs text-[#011C4A] dark:text-white"
                  />
                </div>

                {roleNotice && (
                  <div
                    role="status"
                    className={`p-2.5 rounded-lg text-xs font-medium ${
                      roleNotice.ok
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-orange-50 dark:bg-[#FF6500]/15 text-[#9A3412] dark:text-orange-200'
                    }`}
                  >
                    {roleNotice.message}
                  </div>
                )}

                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#011C4A] dark:bg-[#0064FE] hover:opacity-95 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Staff Role to Firestore
                </button>
              </form>
            ) : (
              <div className="p-3 rounded-xl bg-[#F3F6FB] dark:bg-[#0B1F48] text-xs text-slate-600 dark:text-slate-300">
                Only Operations Admins can assign or update staff roles.
              </div>
            )}
          </div>
        </div>
      </div>

      <QrAssetModal isOpen={qrModalOpen} onClose={() => setQrModalOpen(false)} />
    </div>
  );
}
