import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Navigation,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { LivePhotoCapture } from '../components/LivePhotoCapture';
import {
  CategoryIcon,
  formatIstTimestamp,
  ReportStatusLabel,
  SeverityLabel,
} from '../components/StatusText';
import { DEMO_FIELD_TEAMS, ETA_PRESETS, HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useAuth } from '../services/authContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import { getSlaStatus } from '../services/slaAndExport';
import { EvidencePhoto, FieldSafetyChecklist, HazardCategory } from '../types/hazard';

export function TeamDashboardPage() {
  const { navigate } = useRouter();
  const { t } = useLanguage();
  const { session, logout } = useAuth();
  const { reports, updateSolverAssessment, submitFieldClearance, openAlertBox } =
    useReports();

  const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
  const [activeReportId, setActiveReportId] = useState<string>('');
  const [checklist, setChecklist] = useState<FieldSafetyChecklist>({
    perimeterCordoned: false,
    visualHazardDocumented: false,
    publicDistanceMaintained: false,
    utilityAuthorityNotified: false,
  });
  const [fieldNotes, setFieldNotes] = useState('');
  const [afterPhoto, setAfterPhoto] = useState<EvidencePhoto | undefined>(undefined);
  const [solverCategory, setSolverCategory] = useState<HazardCategory>('broken_wire');
  const [solverEta, setSolverEta] = useState<string>('1–2 hours');
  const [solverAdvisory, setSolverAdvisory] = useState<string>('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const teamReports = useMemo(() => {
    return reports.filter((r) => {
      if (selectedUnitId === 'all') {
        return r.status !== 'submitted';
      }
      return r.assignedTeamId === selectedUnitId;
    });
  }, [reports, selectedUnitId]);

  const activeReport =
    teamReports.find((r) => r.id === activeReportId) ?? teamReports[0];

  const handleSelectReport = (id: string) => {
    setActiveReportId(id);
    setFeedback(null);
    const found = reports.find((r) => r.id === id);
    if (found) {
      setSolverCategory(found.category);
      setSolverEta(found.estimatedResolutionTime ?? '1–2 hours');
      setSolverAdvisory(found.solverAdvisoryNote ?? '');
    }
    if (found?.fieldChecklist) {
      setChecklist(found.fieldChecklist);
      setFieldNotes(found.fieldNotes ?? '');
      setAfterPhoto(found.afterPhoto);
    } else {
      setChecklist({
        perimeterCordoned: false,
        visualHazardDocumented: false,
        publicDistanceMaintained: false,
        utilityAuthorityNotified: false,
      });
      setFieldNotes('');
      setAfterPhoto(found?.afterPhoto);
    }
  };

  const handleSolverAssessmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;
    if (!solverEta.trim()) {
      setFeedback({
        type: 'error',
        message: 'Please enter an estimated solve time (ETA) so area residents stay prepared.',
      });
      return;
    }

    const unitId = activeReport.assignedTeamId ?? 'unit-alpha';
    const unitMeta = DEMO_FIELD_TEAMS.find((u) => u.id === unitId);

    updateSolverAssessment(
      activeReport.id,
      solverCategory,
      solverEta,
      solverAdvisory,
      unitMeta?.name ?? 'Field Crew Solver'
    );

    setFeedback({
      type: 'success',
      message: `Category (${HAZARD_CATEGORIES[solverCategory].shortLabel}) & ETA (~${solverEta}) sent to ${activeReport.city} local area Alert Box.`,
    });
  };

  const handleClearanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;

    const allChecked =
      checklist.perimeterCordoned &&
      checklist.visualHazardDocumented &&
      checklist.publicDistanceMaintained &&
      checklist.utilityAuthorityNotified;

    if (!allChecked) {
      setFeedback({
        type: 'error',
        message:
          'Complete all 4 field safety checklist items before submitting clearance.',
      });
      return;
    }

    const effectiveAfterPhoto = afterPhoto ?? activeReport.afterPhoto;
    if (!effectiveAfterPhoto) {
      setFeedback({
        type: 'error',
        message:
          'Capture or upload an After (Problem Solved) photo so citizens and supervisors can verify resolution.',
      });
      return;
    }

    const unitId = activeReport.assignedTeamId ?? 'unit-alpha';
    const unitMeta = DEMO_FIELD_TEAMS.find((u) => u.id === unitId);

    submitFieldClearance(
      activeReport.id,
      unitId,
      unitMeta?.name ?? 'Demo Field Unit',
      checklist,
      fieldNotes,
      effectiveAfterPhoto
    );

    setFeedback({
      type: 'success',
      message: `Field clearance and After photo logged for ${activeReport.trackingCode}. Status moved to Verification Pending for Admin sign-off.`,
    });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Operations Header */}
      <div className="bg-gradient-to-r from-[#F3F6FB] to-white dark:from-[#071636] dark:to-[#041029] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA]">
            {t('Field Operations · Live Dispatch & PWA Crew Mode', 'फ़ील्ड संचालन · लाइव डिस्पैच और PWA क्रू मोड')}
          </div>
          <h1 className="text-2xl font-bold text-[#011C4A] dark:text-white">
            {t('Field Team Dashboard', 'फ़ील्ड टीम डैशबोर्ड')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-white dark:bg-[#020B1E] border border-slate-200 dark:border-[#1E3A73] rounded-lg">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-md text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white cursor-pointer"
            >
              {t('Admin Dashboard', 'एडमिन डैशबोर्ड')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/team')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#011C4A] dark:bg-[#0064FE] text-white cursor-pointer"
            >
              {t('Field Team Dashboard', 'फ़ील्ड टीम डैशबोर्ड')}
            </button>
          </div>

          <button
            type="button"
            onClick={logout}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#041029] text-[#011C4A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#0C204C] cursor-pointer"
          >
            {session.displayName} ({session.role}) · {t('Sign Out', 'लॉगआउट')}
          </button>
        </div>
      </div>

      {/* Unit Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="unit-select" className="text-xs font-semibold text-[#011C4A] dark:text-slate-200">
            Filter by Demo Field Unit:
          </label>
          <select
            id="unit-select"
            value={selectedUnitId}
            onChange={(e) => setSelectedUnitId(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] text-xs font-medium text-[#011C4A] dark:text-slate-100 bg-white dark:bg-[#020B1E]"
          >
            <option value="all">All Assigned &amp; Triaged Incidents</option>
            {DEMO_FIELD_TEAMS.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name} — {unit.zoneCoverage}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs font-medium text-slate-500 dark:text-slate-300 tabular-nums">
          {teamReports.length} incident(s) in queue
        </span>
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Dispatches List */}
        <div className="lg:col-span-6 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#FF9C00] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E3A73]/70 text-xs font-bold text-[#011C4A] dark:text-white">
            Assigned Field Queue
          </div>
          <div className="divide-y divide-slate-200 dark:divide-[#1E3A73]/60">
            {teamReports.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
                <p>No dispatches assigned to this unit yet.</p>
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Assign an incident from Admin Dashboard &rarr;
                </button>
              </div>
            ) : (
              teamReports.map((rep) => {
                const isSelected = activeReport?.id === rep.id;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => handleSelectReport(rep.id)}
                    className={`w-full text-left p-4 block transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/75 dark:bg-[#0A2252]/80'
                        : 'hover:bg-[#F3F6FB]/70 dark:hover:bg-[#0C204C]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-xs font-bold text-[#011C4A] dark:text-white">
                        {rep.trackingCode}
                      </span>
                      <ReportStatusLabel status={rep.status} />
                    </div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#011C4A] dark:text-white">
                      <CategoryIcon
                        category={rep.category}
                        className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA]"
                      />
                      <span>{HAZARD_CATEGORIES[rep.category].shortLabel}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {rep.city}, {rep.state} · {rep.zone} — {rep.landmark}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <SeverityLabel severity={rep.severity} />
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatIstTimestamp(rep.updatedAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Field Safety Checklist Panel */}
        <div className="lg:col-span-6 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 space-y-5 shadow-xs">
          {activeReport ? (
            <>
              <div className="pb-4 border-b border-slate-200 dark:border-[#1E3A73]/60 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-[#011C4A] dark:text-white">
                    {activeReport.trackingCode}
                  </span>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const sla = getSlaStatus(activeReport);
                      return (
                        <span
                          className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md ${
                            sla.isOverdue
                              ? 'bg-[#FF6500]/15 text-[#FF6500]'
                              : 'bg-blue-50 dark:bg-[#0A2252] text-[#0064FE] dark:text-[#60A5FA]'
                          }`}
                        >
                          SLA: {sla.label}
                        </span>
                      );
                    })()}
                    <ReportStatusLabel status={activeReport.status} />
                  </div>
                </div>
                <h2 className="text-lg font-bold text-[#011C4A] dark:text-white">
                  {HAZARD_CATEGORIES[activeReport.category].label}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {activeReport.city}, {activeReport.state}
                  {activeReport.pinCode ? ` · PIN ${activeReport.pinCode}` : ''} ·{' '}
                  {activeReport.zone} · {activeReport.landmark}
                  {activeReport.assetId ? ` · Asset: ${activeReport.assetId}` : ''}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${activeReport.coordinates.demoLat},${activeReport.coordinates.demoLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0064FE] hover:bg-[#0052D4] text-white text-xs font-semibold transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('Navigate to Site (Google Maps)', 'साइट पर नेविगेट करें (Google Maps)')}</span>
                  </a>
                </div>

                {activeReport.aiTriageSummary && (
                  <div className="p-2.5 rounded-lg bg-blue-50/80 dark:bg-[#041029] border border-blue-200/80 dark:border-[#1E3A73] text-[11px] text-slate-700 dark:text-slate-200 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#0064FE] shrink-0 mt-0.5" />
                    <span>
                      <strong>AI Note:</strong>{' '}
                      {HAZARD_CATEGORIES[activeReport.aiTriageSummary.suggestedCategory].shortLabel} (
                      {activeReport.aiTriageSummary.confidence} confidence).{' '}
                      {activeReport.aiTriageSummary.safetyAdviceEn}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-lg bg-[#FF6500]/5 dark:bg-[#FF6500]/10 border border-[#FF6500]/30 text-xs text-[#011C4A] dark:text-orange-200 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[#FF6500] shrink-0 mt-0.5" />
                <span>
                  Field teams must treat all conductors as energized until verified
                  isolated with appropriate PPE and lockout procedures.
                </span>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`p-3 rounded-lg border text-xs font-medium flex items-start gap-2 ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-[#FF6500]/10 border-[#FF6500]/30 text-[#011C4A] dark:text-orange-200'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#FF6500] shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              {activeReport.status === 'resolved' ? (
                <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 space-y-2">
                  <div className="font-semibold">
                    This report has been verified and closed.
                  </div>
                  <p>{activeReport.fieldNotes}</p>
                  <button
                    type="button"
                    onClick={() => openAlertBox(activeReport.city)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>View &ldquo;Problem Solved&rdquo; Alert Proof</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Step 1: Problem Solver Category & Estimated Time Broadcast */}
                  <form
                    onSubmit={handleSolverAssessmentSubmit}
                    className="p-4 rounded-xl bg-[#F3F6FB]/90 dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/80 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#011C4A] dark:text-white inline-flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA]" />
                        <span>1. Identify Category &amp; Estimated Solve Time (ETA)</span>
                      </h3>
                      {activeReport.estimatedResolutionTime && (
                        <span className="text-[11px] font-bold text-[#0064FE] dark:text-[#60A5FA] tabular-nums">
                          Current ETA: {activeReport.estimatedResolutionTime}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Confirm the exact problem category and share how long repair may take
                      so residents in {activeReport.city} stay alerted in advance.
                    </p>

                    <div className="space-y-1">
                      <label
                        htmlFor="team-solver-category"
                        className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200"
                      >
                        Identified Hazard Category
                      </label>
                      <select
                        id="team-solver-category"
                        value={solverCategory}
                        onChange={(e) =>
                          setSolverCategory(e.target.value as HazardCategory)
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-xs font-medium text-[#011C4A] dark:text-white"
                      >
                        {Object.values(HAZARD_CATEGORIES).map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="team-solver-eta"
                        className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200"
                      >
                        Estimated Time to Solve
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {ETA_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setSolverEta(preset)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                              solverEta === preset
                                ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white border-[#011C4A] dark:border-[#0064FE]'
                                : 'bg-white dark:bg-[#071636] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#1E3A73]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        id="team-solver-eta"
                        type="text"
                        value={solverEta}
                        onChange={(e) => setSolverEta(e.target.value)}
                        placeholder="e.g., 1–2 hours"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-xs text-[#011C4A] dark:text-white"
                      />
                    </div>

                    <input
                      type="text"
                      value={solverAdvisory}
                      onChange={(e) => setSolverAdvisory(e.target.value)}
                      placeholder="Optional resident warning (e.g., Temporary feeder shutdown while replacing wire)..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-xs text-[#011C4A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />

                    <button
                      type="submit"
                      className="w-full h-10 text-xs font-semibold text-white bg-[#011C4A] hover:bg-[#0A2B66] dark:bg-[#0064FE] dark:hover:bg-[#0052D4] rounded-lg transition-colors cursor-pointer"
                    >
                      Confirm Category &amp; Send ETA Alert to Area Residents
                    </button>
                  </form>

                  {/* Step 2: Mandatory Field Safety Checklist & After Photo */}
                  <form onSubmit={handleClearanceSubmit} className="space-y-4">
                    <h3 className="text-sm font-semibold text-[#011C4A] dark:text-white inline-flex items-center gap-2">
                      <ClipboardCheck className="w-4 h-4 text-[#0064FE] dark:text-blue-400" />
                      <span>2. Field Safety Checklist &amp; Solved Proof Photo</span>
                    </h3>

                  <div className="space-y-2.5">
                    {(
                      [
                        [
                          'perimeterCordoned',
                          '10m+ safety perimeter cordoned with caution barriers',
                        ],
                        [
                          'visualHazardDocumented',
                          'Visual site condition documented from safe standoff',
                        ],
                        [
                          'publicDistanceMaintained',
                          'Pedestrians and vehicles routed clear of hazard zone',
                        ],
                        [
                          'utilityAuthorityNotified',
                          'Authorized electrical maintenance contact notified',
                        ],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-start gap-3 p-3 rounded-lg bg-[#F3F6FB] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checklist[key]}
                          onChange={(e) =>
                            setChecklist((prev) => ({
                              ...prev,
                              [key]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 w-4 h-4 accent-[#0064FE]"
                        />
                        <span className="text-xs sm:text-sm text-[#011C4A] dark:text-slate-200">
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>

                  {activeReport.beforePhoto && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F6FB] dark:bg-slate-800 overflow-hidden">
                      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#FF6500] dark:text-orange-400">
                        Before Photo (Submitted by Citizen)
                      </div>
                      <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-950">
                        <img
                          src={activeReport.beforePhoto.dataUrl}
                          alt="Citizen Before hazard photo"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                    <LivePhotoCapture
                      label="After Photo (Click Live Photo After Problem Solved) *"
                      helperText="Capture or upload a clear photo of the repaired site so citizens can see Before & After proof that the hazard is resolved."
                      value={afterPhoto ?? activeReport.afterPhoto}
                      onChange={setAfterPhoto}
                      sampleDemoPhotoUrl="/src/assets/images/demo_after_repaired_pole_1795716651218.jpg"
                      sampleDemoCaption="Field crew photo confirming repaired and safe infrastructure."
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="field-notes"
                      className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200"
                    >
                      Field Observation &amp; Perimeter Notes
                    </label>
                    <textarea
                      id="field-notes"
                      rows={3}
                      value={fieldNotes}
                      onChange={(e) => setFieldNotes(e.target.value)}
                      placeholder="Document barriers placed, voltage caution status, and site condition..."
                      className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {activeReport.status === 'field_cleared_pending_verification' ? (
                      <button
                        type="button"
                        onClick={() => navigate('/admin')}
                        className="text-xs font-bold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        Go to Admin Verification to send &ldquo;Problem Solved&rdquo; alert &rarr;
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Requires Admin Verification to send &ldquo;Problem Solved&rdquo; proof alert
                      </span>
                    )}
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-lg transition-colors cursor-pointer"
                    >
                      Submit Field Clearance &amp; After Photo
                    </button>
                  </div>
                </form>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select an assigned dispatch from the queue to update field clearance.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
