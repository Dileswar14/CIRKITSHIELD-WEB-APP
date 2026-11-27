export type HazardCategory =
  | 'broken_wire'
  | 'transformer_fault'
  | 'waterlogging_electrical'
  | 'exposed_sparking_cable'
  | 'damaged_pole';

export type HazardSeverity = 'critical' | 'high' | 'medium' | 'low';

export type ReportStatus =
  | 'submitted'
  | 'triaged'
  | 'dispatched'
  | 'field_cleared_pending_verification'
  | 'resolved';

export type AppRoute =
  | '/'
  | '/report'
  | '/map'
  | '/track'
  | '/safety'
  | '/about'
  | '/admin'
  | '/team';

export type LanguageCode = 'en' | 'hi';

export interface AuditEvent {
  id: string;
  timestamp: string;
  actorRole: 'Citizen' | 'Operations Admin' | 'Field Team' | 'Authorized Verifier';
  actorLabel: string;
  action: string;
  note: string;
}

export interface FieldSafetyChecklist {
  perimeterCordoned: boolean;
  visualHazardDocumented: boolean;
  publicDistanceMaintained: boolean;
  utilityAuthorityNotified: boolean;
}

export interface VerificationRecord {
  verifierName: string;
  verifierBadgeId: string;
  verifiedAt: string;
  verificationNotes: string;
}

export interface AiTriageSummary {
  suggestedCategory: HazardCategory;
  suggestedSeverity: HazardSeverity;
  isElectricalHazard: boolean;
  isBlurryOrUnclear: boolean;
  qualityWarning?: string;
  confidence: 'high' | 'medium' | 'low';
  safetyAdviceEn: string;
  safetyAdviceHi?: string;
  analyzedAt?: string;
}

export interface CitizenFeedback {
  rating: number;
  comment?: string;
  submittedAt: string;
  authorUid?: string;
}

export type LocationInputMethod =
  | 'manual'
  | 'pincode'
  | 'gps'
  | 'pilot_preset'
  | 'qr_asset'
  | 'whatsapp_bot';

export interface EvidencePhoto {
  dataUrl: string;
  capturedAt: string;
  source: 'live_camera' | 'file_upload' | 'demo_sample';
  caption?: string;
}

export type ReportSyncStatus =
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'failed'
  | 'queued_offline';

export type ReportSyncTarget = 'firestore' | 'server_intake' | 'local_only';

export interface HazardReport {
  id: string;
  trackingCode: string;
  reporterUid?: string;
  category: HazardCategory;
  severity: HazardSeverity;
  status: ReportStatus;
  state: string;
  city: string;
  pinCode?: string;
  zone: string;
  landmark: string;
  assetId?: string;
  locationSource?: LocationInputMethod;
  coordinates: {
    xPct: number;
    yPct: number;
    demoLat: number;
    demoLng: number;
  };
  description: string;
  distanceObservedMeters: number;
  beforePhoto?: EvidencePhoto;
  afterPhoto?: EvidencePhoto;
  aiTriageSummary?: AiTriageSummary;
  /** True once coordinator or field solver confirms/re-identifies the category */
  categoryVerifiedBySolver?: boolean;
  /** Estimated time for problem solvers to fix the hazard (e.g., "1–2 hours") */
  estimatedResolutionTime?: string;
  /** Plain-language public advisory shared with nearby residents */
  solverAdvisoryNote?: string;
  /** Number of additional citizens who confirmed seeing this same active hazard */
  duplicateConfirmations?: number;
  /** Target SLA deadline ISO timestamp */
  slaDueAt?: string;
  reportedAt: string;
  updatedAt: string;
  assignedTeamId?: string;
  fieldChecklist?: FieldSafetyChecklist;
  fieldNotes?: string;
  verificationRecord?: VerificationRecord;
  citizenFeedback?: CitizenFeedback;
  timeline: AuditEvent[];
  /** Indicates clearly that personal contact info is stripped from all public payloads. */
  citizenPiiProtected: true;
  isDemoData: boolean;
  /** Confirmed cloud synchronization lifecycle status */
  syncStatus?: ReportSyncStatus;
  syncTarget?: ReportSyncTarget;
  syncError?: string;
  lastSyncAttemptAt?: string;
}

export interface DuplicateCheckCandidate {
  category: HazardCategory;
  city: string;
  zone: string;
  pinCode?: string;
  landmark?: string;
  assetId?: string;
  lat: number;
  lng: number;
  xPct?: number;
  yPct?: number;
}

export interface DuplicateMatchResult {
  report: HazardReport;
  reason: string;
  distanceMeters: number;
}

export type NotificationKind =
  | 'hazard_reported'
  | 'crew_eta_update'
  | 'field_cleared'
  | 'problem_solved';

export interface LocalAreaNotification {
  id: string;
  reportId: string;
  trackingCode: string;
  kind: NotificationKind;
  title: string;
  message: string;
  category: HazardCategory;
  categoryVerifiedBySolver?: boolean;
  severity: HazardSeverity;
  status: ReportStatus;
  state: string;
  city: string;
  zone: string;
  landmark: string;
  safeDistanceMeters: number;
  estimatedResolutionTime?: string;
  hazardPhoto?: EvidencePhoto;
  proofPhoto?: EvidencePhoto;
  createdAt: string;
  isRead: boolean;
}

export interface CreateReportInput {
  category: HazardCategory;
  severity: HazardSeverity;
  state: string;
  city: string;
  pinCode?: string;
  zone: string;
  landmark: string;
  assetId?: string;
  locationSource: LocationInputMethod;
  xPct: number;
  yPct: number;
  lat: number;
  lng: number;
  description: string;
  distanceObservedMeters: number;
  beforePhoto?: EvidencePhoto;
  aiTriageSummary?: AiTriageSummary;
  /** Optional contact note stored locally in masked/redacted form only; never exposed publicly. */
  optionalCallbackRef?: string;
}

export interface FieldTeamUnit {
  id: string;
  name: string;
  zoneCoverage: string;
  shiftWindow: string;
  isDemoUnit: boolean;
}

export interface BhilaiZoneMeta {
  id: string;
  name: string;
  nameHi: string;
  xPct: number;
  yPct: number;
  demoLat: number;
  demoLng: number;
}

export interface HazardCategoryMeta {
  id: HazardCategory;
  label: string;
  labelHi: string;
  shortLabel: string;
  description: string;
  descriptionHi: string;
  safeDistanceMeters: number;
  immediateAdvice: string;
  immediateAdviceHi: string;
  defaultSeverity: HazardSeverity;
}

export interface PoleAsset {
  assetId: string;
  assetType: 'pole' | 'transformer' | 'feeder_pillar' | 'streetlight';
  city: string;
  zone: string;
  landmark: string;
  lat: number;
  lng: number;
  faultCount: number;
}

export interface AreaSubscription {
  city: string;
  zone?: string;
  webPushEnabled: boolean;
  telegramOptInLabel?: string;
}

export interface WeatherRiskForecast {
  city: string;
  temperatureC: number | null;
  currentRainMm: number;
  windSpeedKmh: number;
  maxRainProbabilityPct: number;
  riskLevel: 'low' | 'elevated' | 'high';
  advisoryEn: string;
  advisoryHi: string;
  fetchedAt: string;
}
