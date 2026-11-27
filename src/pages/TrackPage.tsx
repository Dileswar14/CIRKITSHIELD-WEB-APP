import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
} from 'lucide-react';
import { BeforeAfterGallery } from '../components/BeforeAfterGallery';
import {
  CategoryIcon,
  formatIstTimestamp,
  ReportStatusLabel,
  SeverityLabel,
} from '../components/StatusText';
import { DEMO_FIELD_TEAMS, HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import { HazardSeverity, ReportStatus } from '../types/hazard';

const STATUS_MILESTONES: {
  key: ReportStatus;
  label: string;
  helper: string;
  accentBar: string;
  badgeBg: string;
  Icon: typeof ClipboardList;
}[] = [
  {
    key: 'submitted',
    label: 'Submitted',
    helper: 'Logged safely',
    accentBar: 'border-t-[#0064FE]',
    badgeBg: 'bg-[#0064FE] text-white',
    Icon: ClipboardList,
  },
  {
    key: 'triaged',
    label: 'Triaged',
    helper: 'Urgency set',
    accentBar: 'border-t-[#FF9C00]',
    badgeBg: 'bg-[#FF9C00] text-[#011C4A]',
    Icon: Sparkles,
  },
  {
    key: 'dispatched',
    label: 'Dispatched',
    helper: 'Crew on the way',
    accentBar: 'border-t-[#FF6500]',
    badgeBg: 'bg-[#FF6500] text-white',
    Icon: Send,
  },
  {
    key: 'field_cleared_pending_verification',
    label: 'Field Cleared',
    helper: 'Fixed, awaiting check',
    accentBar: 'border-t-[#0064FE]',
    badgeBg: 'bg-[#0064FE] text-white',
    Icon: Wrench,
  },
  {
    key: 'resolved',
    label: 'Verified Safe',
    helper: 'Approved & closed',
    accentBar: 'border-t-emerald-500',
    badgeBg: 'bg-emerald-600 text-white',
    Icon: ShieldCheck,
  },
];

function getReportTopAccent(status: ReportStatus, severity: HazardSeverity): string {
  if (status === 'resolved') return 'border-t-emerald-500';
  if (severity === 'critical') return 'border-t-[#FF6500]';
  if (severity === 'high') return 'border-t-[#FF9C00]';
  return 'border-t-[#0064FE]';
}

export function TrackPage() {
  const { navState, navigate } = useRouter();
  const { t } = useLanguage();
  const {
    reports,
    getByTrackingCode,
    lastCreatedTrackingCode,
    openAlertBox,
    submitCitizenFeedback,
    retryReportSync,
  } = useReports();

  const initialQuery =
    navState.trackingCode ?? lastCreatedTrackingCode ?? reports[0]?.trackingCode ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [searchedCode, setSearchedCode] = useState(initialQuery);
  const [rating, setRating] = useState<number>(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [retryingSync, setRetryingSync] = useState(false);

  useEffect(() => {
    if (navState.trackingCode) {
      setQuery(navState.trackingCode);
      setSearchedCode(navState.trackingCode);
      setFeedbackNotice(null);
    }
  }, [navState.trackingCode]);

  const matchedReport = searchedCode ? getByTrackingCode(searchedCode) : undefined;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchedCode(query.trim());
    setFeedbackNotice(null);
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedReport) return;
    const res = submitCitizenFeedback(matchedReport.id, rating, feedbackComment);
    if (res.ok) {
      setFeedbackNotice(
        t(
          'Thank you! Your post-repair quality feedback has been recorded.',
          'धन्यवाद! मरम्मत के बाद आपका फ़ीडबैक दर्ज कर लिया गया है।'
        )
      );
      setFeedbackComment('');
    }
  };

  const activeStageIndex = matchedReport
    ? STATUS_MILESTONES.findIndex((m) => m.key === matchedReport.status)
    : -1;

  const assignedTeam = matchedReport?.assignedTeamId
    ? DEMO_FIELD_TEAMS.find((t) => t.id === matchedReport.assignedTeamId)
    : undefined;

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA]">
          {t('Public Report Verification & Audit Trail', 'सार्वजनिक रिपोर्ट सत्यापन और ऑडिट लॉग')}
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
          {t('Track an Electrical Hazard Report', 'विद्युत जोखिम रिपोर्ट ट्रैक करें')}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
          {t(
            'Enter a CIRKITSHIELD tracking ID to check live progress, Before & After photos, and authorized verification records in plain language.',
            'लाइव प्रगति, पहले और बाद की फ़ोटो तथा सत्यापन रिकॉर्ड देखने के लिए CIRKITSHIELD ट्रैकिंग आईडी दर्ज करें।'
          )}
        </p>
      </div>

      {/* Search Form Card */}
      <form
        onSubmit={handleSearch}
        className="bg-gradient-to-br from-[#F3F6FB] to-white dark:from-[#071636] dark:to-[#041029] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter tracking code (e.g., CS-BHL-2026-0142)"
              aria-label="Tracking ID"
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] font-mono text-sm text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="px-6 h-11 text-sm font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-xs"
          >
            Track Report
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-medium">Quick demo tracking IDs:</span>
          {reports.slice(0, 5).map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => {
                setQuery(rep.trackingCode);
                setSearchedCode(rep.trackingCode);
              }}
              className={`px-3 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                searchedCode.toUpperCase() === rep.trackingCode.toUpperCase()
                  ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white border-[#011C4A] dark:border-[#0064FE]'
                  : 'bg-white dark:bg-[#020B1E] text-[#011C4A] dark:text-slate-200 border-slate-200 dark:border-[#1E3A73] hover:border-[#0064FE]'
              }`}
            >
              {rep.trackingCode}
            </button>
          ))}
        </div>
      </form>

      {/* Results Card */}
      {matchedReport ? (
        <div
          className={`bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 ${getReportTopAccent(
            matchedReport.status,
            matchedReport.severity
          )} rounded-2xl p-6 sm:p-8 space-y-8 shadow-xs`}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#1E3A73]/60">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono font-bold text-base text-[#011C4A] dark:text-white tabular-nums">
                  {matchedReport.trackingCode}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <SeverityLabel severity={matchedReport.severity} />
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <ReportStatusLabel status={matchedReport.status} />
              </div>

              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-bold text-[#011C4A] dark:text-white flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0064FE] to-[#011C4A] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <CategoryIcon category={matchedReport.category} className="w-5 h-5" />
                  </span>
                  <span>{HAZARD_CATEGORIES[matchedReport.category].label}</span>
                </h2>
                {matchedReport.categoryVerifiedBySolver && (
                  <div className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA] pl-13">
                    Category verified by problem solver team
                  </div>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                <strong className="text-[#011C4A] dark:text-white">
                  {matchedReport.city}, {matchedReport.state}
                </strong>
                {matchedReport.pinCode ? ` · PIN ${matchedReport.pinCode}` : ''} —{' '}
                {matchedReport.zone} ({matchedReport.landmark})
              </p>
            </div>

            <div className="bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 rounded-xl p-3.5 text-xs text-slate-600 dark:text-slate-300 sm:text-right space-y-1.5 shrink-0">
              {matchedReport.estimatedResolutionTime && (
                <div className="inline-flex sm:justify-end items-center gap-1.5 text-[#0064FE] dark:text-[#60A5FA] font-bold">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>ETA: {matchedReport.estimatedResolutionTime}</span>
                </div>
              )}
              <div className="tabular-nums">
                Reported: <strong className="text-[#011C4A] dark:text-white">{formatIstTimestamp(matchedReport.reportedAt)}</strong>
              </div>
              <div className="tabular-nums">
                Last Update: <strong className="text-[#011C4A] dark:text-white">{formatIstTimestamp(matchedReport.updatedAt)}</strong>
              </div>
              <button
                type="button"
                onClick={() => openAlertBox(matchedReport.city)}
                className="inline-flex items-center gap-1 text-[#FF6500] dark:text-[#FF9C00] font-semibold hover:underline pt-0.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                <span>View {matchedReport.city} Alert Box</span>
              </button>
            </div>
          </div>

          {(matchedReport.syncStatus === 'failed' ||
            matchedReport.syncStatus === 'queued_offline' ||
            (matchedReport.syncStatus === 'pending' &&
              matchedReport.syncTarget === 'server_intake')) && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                matchedReport.syncStatus === 'failed'
                  ? 'bg-[#FF6500]/10 border-[#FF6500]/40 text-[#011C4A] dark:text-orange-100'
                  : matchedReport.syncStatus === 'queued_offline'
                    ? 'bg-amber-50 dark:bg-[#261906] border-amber-300 dark:border-[#FF9C00]/40 text-amber-950 dark:text-amber-100'
                    : 'bg-blue-50 dark:bg-[#0A2252] border-blue-200 dark:border-[#0064FE]/40 text-[#011C4A] dark:text-blue-100'
              }`}
            >
              <div>
                <span className="font-bold">
                  Cloud Sync ({matchedReport.syncStatus}):{' '}
                </span>
                {matchedReport.syncStatus === 'failed'
                  ? matchedReport.syncError || 'Cloud synchronization failed and awaits retry.'
                  : matchedReport.syncStatus === 'queued_offline'
                    ? 'Saved offline locally and waiting for connection to sync.'
                    : 'Validated and stored on server public intake (/api/reports/public); Firestore Admin persistence is not yet enabled.'}
              </div>
              {(matchedReport.syncStatus === 'failed' ||
                matchedReport.syncStatus === 'queued_offline') && (
                <button
                  type="button"
                  disabled={retryingSync}
                  onClick={async () => {
                    setRetryingSync(true);
                    const res = await retryReportSync(matchedReport.id);
                    if (res.report && res.report.trackingCode !== searchedCode) {
                      setQuery(res.report.trackingCode);
                      setSearchedCode(res.report.trackingCode);
                    }
                    setRetryingSync(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0064FE] hover:bg-[#0052D4] text-white font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${retryingSync ? 'animate-spin' : ''}`}
                  />
                  <span>{retryingSync ? 'Retrying...' : 'Retry Sync'}</span>
                </button>
              )}
            </div>
          )}

          {/* 5-Stage Progress Cards */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#011C4A] dark:text-white">
                Step-by-Step Progress (5 Stages)
              </h3>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                Stage {activeStageIndex + 1} of {STATUS_MILESTONES.length}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {STATUS_MILESTONES.map((step, idx) => {
                const completed = idx < activeStageIndex;
                const isCurrent = idx === activeStageIndex;
                const StepIcon = step.Icon;

                return (
                  <div
                    key={step.key}
                    className={`p-3.5 rounded-xl border border-t-4 transition-all ${
                      isCurrent
                        ? `${step.accentBar} border-[#0064FE]/50 dark:border-[#3B82F6]/60 bg-gradient-to-b from-blue-50/90 to-white dark:from-[#0A2356]/90 dark:to-[#041029] shadow-sm`
                        : completed
                          ? 'border-t-emerald-500 border-emerald-200/80 dark:border-emerald-500/35 bg-gradient-to-b from-emerald-50/75 to-white dark:from-emerald-950/30 dark:to-[#041029]'
                          : 'border-t-slate-300 dark:border-t-[#1E3A73] border-slate-200 dark:border-[#1E3A73]/60 bg-[#F3F6FB]/70 dark:bg-[#041029]/60 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`w-7 h-7 rounded-lg text-[11px] font-display font-bold flex items-center justify-center ${
                          isCurrent
                            ? step.badgeBg
                            : completed
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-[#0E224D] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <StepIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        0{idx + 1}
                      </span>
                    </div>

                    <div
                      className={`text-xs font-bold ${
                        isCurrent
                          ? 'text-[#0064FE] dark:text-[#60A5FA]'
                          : completed
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {step.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {isCurrent ? `Current · ${step.helper}` : step.helper}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Operational Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#F3F6FB]/75 dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/70 border-t-4 border-t-[#FF9C00] rounded-2xl p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-[#011C4A] dark:text-white">
                Public Incident Summary
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {matchedReport.description}
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums pt-1">
                Citizen safe observation distance: {matchedReport.distanceObservedMeters}m away
                {matchedReport.duplicateConfirmations
                  ? ` · ${1 + matchedReport.duplicateConfirmations} community sightings confirmed`
                  : ''}
              </p>
            </div>

            <div
              className={`rounded-2xl p-5 space-y-2.5 border border-t-4 ${
                matchedReport.verificationRecord
                  ? 'bg-gradient-to-br from-emerald-50/80 to-white dark:from-emerald-950/35 dark:to-[#041029] border-emerald-200 dark:border-emerald-500/40 border-t-emerald-500'
                  : 'bg-gradient-to-br from-blue-50/75 to-white dark:from-[#0A2252]/75 dark:to-[#041029] border-blue-200/80 dark:border-[#0064FE]/40 border-t-[#0064FE]'
              }`}
            >
              <h3 className="text-sm font-bold text-[#011C4A] dark:text-white">
                Assignment, ETA &amp; Verification Policy
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Assigned Unit:{' '}
                <strong className="text-[#011C4A] dark:text-white">
                  {assignedTeam ? assignedTeam.name : 'Pending triage assignment'}
                </strong>
              </p>
              {matchedReport.estimatedResolutionTime && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Estimated Repair Time:{' '}
                  <strong className="text-[#0064FE] dark:text-[#60A5FA] tabular-nums">
                    {matchedReport.estimatedResolutionTime}
                  </strong>
                </p>
              )}
              {matchedReport.solverAdvisoryNote && (
                <p className="text-xs text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-[#020B1E]/70 border border-slate-200 dark:border-[#1E3A73] rounded-lg p-2.5">
                  <strong>Resident Advisory:</strong> {matchedReport.solverAdvisoryNote}
                </p>
              )}
              {matchedReport.verificationRecord ? (
                <div className="pt-2.5 border-t border-emerald-200/80 dark:border-emerald-500/30 space-y-1 text-xs text-emerald-800 dark:text-emerald-300">
                  <div className="font-bold inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Authorized Resolution Verified
                  </div>
                  <div>
                    Verifier: {matchedReport.verificationRecord.verifierName} (
                    <span className="font-mono">
                      {matchedReport.verificationRecord.verifierBadgeId}
                    </span>
                    )
                  </div>
                  <div>
                    Notes: {matchedReport.verificationRecord.verificationNotes}
                  </div>
                </div>
              ) : (
                <div className="pt-2.5 border-t border-blue-200/70 dark:border-[#1E3A73] text-xs text-slate-600 dark:text-slate-300 inline-flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                  <span>
                    Reports are never marked resolved until field safety checklists, an
                    After photo, and authorized sign-off are completed.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Before & After Photo Proof */}
          <div className="pt-2 border-t border-slate-200 dark:border-[#1E3A73]/60">
            <BeforeAfterGallery
              beforePhoto={matchedReport.beforePhoto}
              afterPhoto={matchedReport.afterPhoto}
              status={matchedReport.status}
            />
          </div>

          {/* Citizen Post-Resolution Feedback ("Fix sahi laga?") */}
          {matchedReport.status === 'resolved' && (
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/75 to-white dark:from-emerald-950/30 dark:to-[#041029] border border-emerald-200 dark:border-emerald-500/40 border-t-4 border-t-emerald-500 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#011C4A] dark:text-white">
                    {t('Fix sahi laga? — Citizen Quality Feedback', 'क्या मरम्मत सही लगी? — नागरिक फ़ीडबैक')}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t(
                      'Rate the repair quality and safety cleanliness of the resolved site.',
                      'समाधान किए गए स्थान की मरम्मत गुणवत्ता और सुरक्षा को रेटिंग दें।'
                    )}
                  </p>
                </div>
                {matchedReport.citizenFeedback && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {matchedReport.citizenFeedback.rating}/5 {t('Rated', 'रेटेड')}
                  </span>
                )}
              </div>

              {matchedReport.citizenFeedback ? (
                <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#020B1E]/70 border border-emerald-200/70 dark:border-emerald-500/30 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                  <div className="flex items-center gap-1 text-[#FF9C00]">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= matchedReport.citizenFeedback!.rating
                            ? 'fill-[#FF9C00] text-[#FF9C00]'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                  {matchedReport.citizenFeedback.comment && (
                    <p className="pt-1 italic">&ldquo;{matchedReport.citizenFeedback.comment}&rdquo;</p>
                  )}
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('Submitted on', 'जमा किया गया')}:{' '}
                    {formatIstTimestamp(matchedReport.citizenFeedback.submittedAt)}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleFeedbackSubmit} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#011C4A] dark:text-slate-200">
                      {t('Your Rating:', 'आपकी रेटिंग:')}
                    </span>
                    <div className="flex items-center gap-1" role="group" aria-label="Star rating">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          aria-label={`${n} stars`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 transition-colors ${
                              n <= rating
                                ? 'fill-[#FF9C00] text-[#FF9C00]'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <span className="text-xs font-mono font-bold text-[#011C4A] dark:text-white tabular-nums">
                      {rating}/5
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder={t(
                        'Optional: Is the street wire/pole safe now?',
                        'वैकल्पिक: क्या अब सड़क पर खंभा/तार सुरक्षित है?'
                      )}
                      className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-xs sm:text-sm text-[#011C4A] dark:text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
                    >
                      {t('Submit Feedback', 'फ़ीडबैक भेजें')}
                    </button>
                  </div>
                </form>
              )}

              {feedbackNotice && (
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {feedbackNotice}
                </div>
              )}
            </div>
          )}

          {/* Audit Timeline */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-[#011C4A] dark:text-white">
              Chronological Audit Log
            </h3>
            <ol className="space-y-3">
              {matchedReport.timeline.map((event, idx) => (
                <li
                  key={event.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#1E3A73]/80 bg-[#F3F6FB]/50 dark:bg-[#041029]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-[#011C4A] dark:bg-[#0064FE] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#011C4A] dark:text-white">
                          {event.action}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="text-[#0064FE] dark:text-[#60A5FA] font-medium">
                          {event.actorLabel}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{event.note}</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0 pl-10 sm:pl-0">
                    {formatIstTimestamp(event.timestamp)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#FF9C00] rounded-2xl p-10 text-center space-y-3">
          <h2 className="text-lg font-bold text-[#011C4A] dark:text-white">
            No report found for &ldquo;{searchedCode}&rdquo;
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Check the tracking code format (e.g., CS-BHL-2026-0142) or click one of the
            sample demo IDs above.
          </p>
          <button
            type="button"
            onClick={() => navigate('/map')}
            className="text-sm font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
          >
            Browse all incidents on the Hazard Map &rarr;
          </button>
        </div>
      )}
    </div>
  );
}
