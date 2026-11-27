import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BHILAI_ZONES,
  HAZARD_CATEGORIES,
  INITIAL_DEMO_REPORTS,
} from '../data/bhilaiSeedData';
import {
  AreaSubscription,
  CitizenFeedback,
  CreateReportInput,
  DuplicateCheckCandidate,
  DuplicateMatchResult,
  EvidencePhoto,
  FieldSafetyChecklist,
  HazardCategory,
  HazardReport,
  HazardSeverity,
  LocalAreaNotification,
  ReportSyncStatus,
} from '../types/hazard';
import { useAuth } from './authContext';
import { findDuplicateHazardReport } from './duplicateDetection';
import { auth, db, getAppCheckToken, handleFirestoreError, OperationType } from './firebase';
import { computeSlaDueAt, suggestUnitForZone } from './slaAndExport';

const STORAGE_KEY = 'cirkitshield_india_demo_reports_v2';
const NOTIF_STORAGE_KEY = 'cirkitshield_area_notifications_v1';
const OFFLINE_QUEUE_KEY = 'cirkitshield_offline_queue_v1';
const RADIUS_STORAGE_KEY = 'cirkitshield_dup_radius_v1';
const SUBSCRIPTION_STORAGE_KEY = 'cirkitshield_area_subscription_v1';

export type CreateReportResult =
  | {
      ok: true;
      report: HazardReport;
      syncStatus: ReportSyncStatus;
      syncedToCloud: boolean;
      queuedOffline: boolean;
      errorMessage?: string;
    }
  | {
      ok: false;
      reason: 'duplicate' | 'validation' | 'rate_limited';
      duplicate?: DuplicateMatchResult;
      errorMessage: string;
    };

export interface RetryReportSyncResult {
  ok: boolean;
  report?: HazardReport;
  syncStatus: ReportSyncStatus;
  syncedToCloud: boolean;
  errorMessage?: string;
}

interface QueuedAction {
  id: string;
  reportId?: string;
  type: 'create_report' | 'field_clearance';
  payload: unknown;
  createdAt: string;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Timestamp)) {
      // Preserve FieldValue sentinels (e.g. serverTimestamp)
      if ('_methodName' in (v as object)) {
        out[k] = v;
      } else {
        out[k] = stripUndefined(v as Record<string, unknown>);
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

function stripClientSyncMetadata(report: HazardReport): Record<string, unknown> {
  const {
    syncStatus: _syncStatus,
    syncTarget: _syncTarget,
    syncError: _syncError,
    lastSyncAttemptAt: _lastSyncAttemptAt,
    ...rest
  } = report;
  return rest;
}

function extractSyncErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') return parsed.error;
    } catch {
      // Plain error message
    }
    return err.message;
  }
  return 'Cloud synchronization failed. Please retry.';
}

function buildPublicIntakePayload(report: HazardReport) {
  return {
    category: report.category,
    severity: report.severity,
    state: report.state,
    city: report.city,
    ...(report.pinCode ? { pinCode: report.pinCode } : {}),
    zone: report.zone,
    landmark: report.landmark,
    ...(report.assetId ? { assetId: report.assetId } : {}),
    locationSource: report.locationSource ?? 'manual',
    coordinates: report.coordinates,
    description: report.description,
    distanceObservedMeters: report.distanceObservedMeters,
    ...(report.beforePhoto ? { beforePhoto: report.beforePhoto } : {}),
    ...(report.aiTriageSummary ? { aiTriageSummary: report.aiTriageSummary } : {}),
  };
}

function sanitizePhotoForFirestore(photo?: EvidencePhoto): EvidencePhoto | undefined {
  if (!photo || !photo.dataUrl) return undefined;
  if (photo.dataUrl.length > 250000) return undefined;
  return {
    dataUrl: photo.dataUrl,
    capturedAt: photo.capturedAt || new Date().toISOString(),
    source: photo.source,
    ...(photo.caption ? { caption: photo.caption.slice(0, 190) } : {}),
  };
}

function timestampToIso(val: unknown, fallbackIso: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) return val;
  return fallbackIso;
}

async function dispatchRealNotifications(
  notif: LocalAreaNotification,
  subscription: AreaSubscription
) {
  // 1. Browser Native Notification if subscribed & permitted
  const areaMatch =
    subscription.city === 'all' ||
    subscription.city.trim().toLowerCase() === notif.city.trim().toLowerCase();

  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    subscription.webPushEnabled &&
    areaMatch &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification(`CIRKITSHIELD: ${notif.title}`, {
        body: notif.message.slice(0, 180),
        icon: '/pwa-192x192.png',
        tag: notif.trackingCode,
      });
    } catch {
      // Ignore notification construction failure in restricted frames
    }
  }

  // 2. Server-side Telegram / Webhook relay (no-op gracefully if token unset)
  try {
    await fetch('/api/alerts/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: notif.title,
        message: notif.message,
        city: notif.city,
        zone: notif.zone,
        trackingCode: notif.trackingCode,
      }),
    });
  } catch {
    // Non-blocking alert relay
  }
}

export interface IReportRepository {
  getAll(): HazardReport[];
  getByTrackingCode(code: string): HazardReport | undefined;
  findDuplicateReport(candidate: DuplicateCheckCandidate): DuplicateMatchResult | null;
  confirmDuplicateSighting(reportId: string): {
    ok: boolean;
    alreadyConfirmed: boolean;
  };
  createReport(input: CreateReportInput): Promise<CreateReportResult>;
  retryReportSync(reportId: string): Promise<RetryReportSyncResult>;
  triageAndDispatch(
    reportId: string,
    severity: HazardSeverity,
    teamId: string | undefined,
    adminLabel: string,
    note: string,
    options?: {
      category?: HazardCategory;
      estimatedResolutionTime?: string;
      solverAdvisoryNote?: string;
    }
  ): void;
  updateSolverAssessment(
    reportId: string,
    category: HazardCategory,
    estimatedResolutionTime: string,
    solverAdvisoryNote: string,
    actorLabel: string
  ): void;
  submitFieldClearance(
    reportId: string,
    teamId: string,
    teamLabel: string,
    checklist: FieldSafetyChecklist,
    fieldNotes: string,
    afterPhoto?: EvidencePhoto
  ): void;
  authorizeResolution(
    reportId: string,
    verifierName: string,
    verifierBadgeId: string,
    verificationNotes: string
  ): { ok: true } | { ok: false; reason: string };
  submitCitizenFeedback(
    reportId: string,
    rating: number,
    comment?: string
  ): { ok: boolean; reason?: string };
  resetDemoReports(): void;
}

function buildInitialNotifications(): LocalAreaNotification[] {
  const rep0142 = INITIAL_DEMO_REPORTS.find((r) => r.id === 'rep-0142');
  const rep0137 = INITIAL_DEMO_REPORTS.find((r) => r.id === 'rep-0137');
  const rep0139 = INITIAL_DEMO_REPORTS.find((r) => r.id === 'rep-0139');
  const rep0134 = INITIAL_DEMO_REPORTS.find((r) => r.id === 'rep-0134');

  const seeded: LocalAreaNotification[] = [];

  if (rep0139) {
    const safeDist = HAZARD_CATEGORIES[rep0139.category].safeDistanceMeters;
    seeded.push({
      id: 'notif-seed-0139',
      reportId: rep0139.id,
      trackingCode: rep0139.trackingCode,
      kind: 'hazard_reported',
      title: `Danger Alert in ${rep0139.zone}, ${rep0139.city}`,
      message: `${HAZARD_CATEGORIES[rep0139.category].label}: ${rep0139.description} Stay at least ${safeDist}m clear of ${rep0139.landmark}.`,
      category: rep0139.category,
      categoryVerifiedBySolver: false,
      severity: rep0139.severity,
      status: rep0139.status,
      state: rep0139.state,
      city: rep0139.city,
      zone: rep0139.zone,
      landmark: rep0139.landmark,
      safeDistanceMeters: safeDist,
      hazardPhoto: rep0139.beforePhoto,
      createdAt: rep0139.reportedAt,
      isRead: false,
    });
  }

  if (rep0137) {
    const safeDist = HAZARD_CATEGORIES[rep0137.category].safeDistanceMeters;
    seeded.push({
      id: 'notif-seed-0137',
      reportId: rep0137.id,
      trackingCode: rep0137.trackingCode,
      kind: 'crew_eta_update',
      title: `Crew ETA (${rep0137.estimatedResolutionTime}) · ${rep0137.zone}, ${rep0137.city}`,
      message: `Problem category confirmed as ${HAZARD_CATEGORIES[rep0137.category].label}. Estimated solve time: ${rep0137.estimatedResolutionTime}. ${rep0137.solverAdvisoryNote || `Stay ${safeDist}m+ clear.`}`,
      category: rep0137.category,
      categoryVerifiedBySolver: true,
      severity: rep0137.severity,
      status: rep0137.status,
      state: rep0137.state,
      city: rep0137.city,
      zone: rep0137.zone,
      landmark: rep0137.landmark,
      safeDistanceMeters: safeDist,
      estimatedResolutionTime: rep0137.estimatedResolutionTime,
      hazardPhoto: rep0137.beforePhoto,
      createdAt: rep0137.updatedAt,
      isRead: false,
    });
  }

  if (rep0142) {
    const safeDist = HAZARD_CATEGORIES[rep0142.category].safeDistanceMeters;
    seeded.push({
      id: 'notif-seed-0142',
      reportId: rep0142.id,
      trackingCode: rep0142.trackingCode,
      kind: 'crew_eta_update',
      title: `Crew Dispatched (${rep0142.estimatedResolutionTime}) · ${rep0142.zone}, ${rep0142.city}`,
      message: `Category verified: ${HAZARD_CATEGORIES[rep0142.category].label}. Estimated repair time: ${rep0142.estimatedResolutionTime}. ${rep0142.solverAdvisoryNote || `Keep ${safeDist}m+ away.`}`,
      category: rep0142.category,
      categoryVerifiedBySolver: true,
      severity: rep0142.severity,
      status: rep0142.status,
      state: rep0142.state,
      city: rep0142.city,
      zone: rep0142.zone,
      landmark: rep0142.landmark,
      safeDistanceMeters: safeDist,
      estimatedResolutionTime: rep0142.estimatedResolutionTime,
      hazardPhoto: rep0142.beforePhoto,
      createdAt: rep0142.updatedAt,
      isRead: false,
    });
  }

  if (rep0134) {
    const safeDist = HAZARD_CATEGORIES[rep0134.category].safeDistanceMeters;
    seeded.push({
      id: 'notif-seed-0134',
      reportId: rep0134.id,
      trackingCode: rep0134.trackingCode,
      kind: 'problem_solved',
      title: `Problem Solved & Verified Safe · ${rep0134.zone}, ${rep0134.city}`,
      message: `The ${HAZARD_CATEGORIES[rep0134.category].label.toLowerCase()} near ${rep0134.landmark} has been repaired and verified safe. View Before & After proof photos below.`,
      category: rep0134.category,
      categoryVerifiedBySolver: true,
      severity: rep0134.severity,
      status: rep0134.status,
      state: rep0134.state,
      city: rep0134.city,
      zone: rep0134.zone,
      landmark: rep0134.landmark,
      safeDistanceMeters: safeDist,
      estimatedResolutionTime: rep0134.estimatedResolutionTime,
      hazardPhoto: rep0134.beforePhoto,
      proofPhoto: rep0134.afterPhoto,
      createdAt: rep0134.updatedAt,
      isRead: true,
    });
  }

  return seeded;
}

function loadInitialReports(): HazardReport[] {
  if (typeof window === 'undefined') return INITIAL_DEMO_REPORTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_DEMO_REPORTS;
    const parsed = JSON.parse(raw) as HazardReport[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return INITIAL_DEMO_REPORTS;
  } catch {
    return INITIAL_DEMO_REPORTS;
  }
}

function loadInitialNotifications(): LocalAreaNotification[] {
  if (typeof window === 'undefined') return buildInitialNotifications();
  try {
    const raw = window.localStorage.getItem(NOTIF_STORAGE_KEY);
    if (!raw) return buildInitialNotifications();
    const parsed = JSON.parse(raw) as LocalAreaNotification[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return buildInitialNotifications();
  } catch {
    return buildInitialNotifications();
  }
}

function formatNowIso(): string {
  return new Date().toISOString();
}

let localIdSeq = 0;

function nextLocalIdentifiers(existing: HazardReport[], city: string): {
  id: string;
  trackingCode: string;
} {
  localIdSeq += 1;
  const now = Date.now();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const id = `rep-${now}-${localIdSeq}-${rand.toLowerCase()}`;
  const num = 205 + existing.length + localIdSeq;
  const padded = String(num).padStart(4, '0');
  const prefix = city.trim().toLowerCase() === 'bhilai' ? 'CS-BHL' : 'CS-IND';
  const trackingCode = `${prefix}-2026-${padded}-${rand}`;
  return { id, trackingCode };
}

interface ReportContextValue extends IReportRepository {
  reports: HazardReport[];
  cloudConnected: boolean;
  cloudReportCount: number;
  syncBaselineToCloud: () => Promise<number>;
  lastCreatedTrackingCode: string | null;
  notifications: LocalAreaNotification[];
  unreadCount: number;
  selectedAlertArea: string;
  setSelectedAlertArea: (city: string) => void;
  areaSubscription: AreaSubscription;
  updateAreaSubscription: (next: AreaSubscription) => Promise<void>;
  duplicateRadiusMeters: number;
  setDuplicateRadiusMeters: (meters: number) => void;
  offlineQueueCount: number;
  failedSyncCount: number;
  flushOfflineQueue: () => Promise<number>;
  isAlertBoxOpen: boolean;
  openAlertBox: (areaFilter?: string) => void;
  closeAlertBox: () => void;
  activeToast: LocalAreaNotification | null;
  dismissToast: () => void;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  confirmedDuplicateIds: string[];
}

const ReportContext = createContext<ReportContextValue | null>(null);

export function ReportProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [reports, setReports] = useState<HazardReport[]>(loadInitialReports);
  const [cloudReports, setCloudReports] = useState<HazardReport[]>([]);
  const [cloudNotifications, setCloudNotifications] = useState<LocalAreaNotification[]>([]);
  const [cloudConnected, setCloudConnected] = useState(false);

  const [notifications, setNotifications] = useState<LocalAreaNotification[]>(
    loadInitialNotifications
  );
  const [lastCreatedTrackingCode, setLastCreatedTrackingCode] = useState<string | null>(
    null
  );
  const [selectedAlertArea, setSelectedAlertArea] = useState<string>('all');
  const [isAlertBoxOpen, setIsAlertBoxOpen] = useState<boolean>(false);
  const [activeToast, setActiveToast] = useState<LocalAreaNotification | null>(null);
  const [confirmedDuplicateIds, setConfirmedDuplicateIds] = useState<string[]>([]);

  const [duplicateRadiusMeters, setDuplicateRadiusMetersState] = useState<number>(() => {
    if (typeof window === 'undefined') return 350;
    const saved = Number(window.localStorage.getItem(RADIUS_STORAGE_KEY));
    return Number.isFinite(saved) && saved >= 50 && saved <= 1000 ? saved : 350;
  });

  const [areaSubscription, setAreaSubscription] = useState<AreaSubscription>(() => {
    if (typeof window === 'undefined') {
      return { city: 'Bhilai', webPushEnabled: false };
    }
    try {
      const raw = window.localStorage.getItem(SUBSCRIPTION_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as AreaSubscription;
    } catch {
      // Ignore
    }
    return { city: 'Bhilai', webPushEnabled: false };
  });

  const [offlineQueue, setOfflineQueue] = useState<QueuedAction[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as QueuedAction[]) : [];
    } catch {
      return [];
    }
  });

  const reportsRef = React.useRef<HazardReport[]>(reports);
  reportsRef.current = reports;
  const offlineQueueRef = React.useRef<QueuedAction[]>(offlineQueue);
  offlineQueueRef.current = offlineQueue;

  // Real-time Firestore Listeners for /reports and /notifications
  useEffect(() => {
    const reportsQuery = query(
      collection(db, 'reports'),
      where('citizenPiiProtected', '==', true)
    );
    const unsubReports = onSnapshot(
      reportsQuery,
      (snapshot) => {
        setCloudConnected(true);
        const docs: HazardReport[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const repAt = timestampToIso(d.reportedAt, new Date().toISOString());
          const updAt = timestampToIso(d.updatedAt, repAt);
          docs.push({
            ...(d as unknown as HazardReport),
            id: docSnap.id,
            reportedAt: repAt,
            updatedAt: updAt,
            syncStatus: 'synced',
            syncTarget: 'firestore',
            syncError: undefined,
          });
        });
        docs.sort((a, b) => Date.parse(b.reportedAt) - Date.parse(a.reportedAt));
        setCloudReports(docs);
      },
      (error) => {
        console.warn('Firestore reports listener notice:', error.message);
      }
    );

    const notifsQuery = query(
      collection(db, 'notifications'),
      where('citizenPiiProtected', '==', true)
    );
    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snapshot) => {
        const docs: LocalAreaNotification[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          docs.push({
            ...(d as unknown as LocalAreaNotification),
            id: docSnap.id,
            createdAt: timestampToIso(d.createdAtIso ?? d.createdAt, new Date().toISOString()),
            isRead: false,
          });
        });
        docs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        setCloudNotifications(docs);
      },
      (error) => {
        console.warn('Firestore notifications listener notice:', error.message);
      }
    );

    // Hydrate server-accepted anonymous citizen reports on mount
    let active = true;
    fetch('/api/reports/public')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; reports?: HazardReport[] } | null) => {
        if (!active || !data?.ok || !Array.isArray(data.reports) || data.reports.length === 0) {
          return;
        }
        setReports((prev) => {
          const byId = new Map<string, HazardReport>();
          prev.forEach((r) => byId.set(r.id, r));
          data.reports!.forEach((srv) => {
            const existing = byId.get(srv.id);
            if (!existing || existing.syncTarget !== 'firestore') {
              byId.set(srv.id, srv);
            }
          });
          return Array.from(byId.values()).sort(
            (a, b) => Date.parse(b.reportedAt) - Date.parse(a.reportedAt)
          );
        });
      })
      .catch(() => {
        // Non-blocking hydration when offline or mocked
      });

    return () => {
      active = false;
      unsubReports();
      unsubNotifs();
    };
  }, []);

  // Merge Firestore live data seamlessly with local baseline
  useEffect(() => {
    if (cloudReports.length > 0) {
      setReports((prev) => {
        const byId = new Map<string, HazardReport>();
        prev.forEach((r) => byId.set(r.id, r));
        cloudReports.forEach((r) => byId.set(r.id, r));
        return Array.from(byId.values()).sort(
          (a, b) => Date.parse(b.reportedAt) - Date.parse(a.reportedAt)
        );
      });
    }
  }, [cloudReports]);

  useEffect(() => {
    if (cloudNotifications.length > 0) {
      setNotifications((prev) => {
        const readSet = new Set(prev.filter((p) => p.isRead).map((p) => p.id));
        const byId = new Map<string, LocalAreaNotification>();
        prev.forEach((n) => byId.set(n.id, n));
        cloudNotifications.forEach((n) =>
          byId.set(n.id, { ...n, isRead: readSet.has(n.id) })
        );
        return Array.from(byId.values())
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .slice(0, 50);
      });
    }
  }, [cloudNotifications]);

  // Sync sanitized PII-free hazard snapshot to Express Open Data endpoint
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/sync-snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        hazards: reports.map((r) => ({
          trackingCode: r.trackingCode,
          category: r.category,
          severity: r.severity,
          status: r.status,
          state: r.state,
          city: r.city,
          zone: r.zone,
          landmark: r.landmark,
          assetId: r.assetId,
          lat: r.coordinates.demoLat,
          lng: r.coordinates.demoLng,
          duplicateConfirmations: r.duplicateConfirmations ?? 0,
          estimatedResolutionTime: r.estimatedResolutionTime,
          reportedAt: r.reportedAt,
          updatedAt: r.updatedAt,
        })),
      }),
    }).catch(() => {
      // Non-blocking sync
    });
    return () => controller.abort();
  }, [reports]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch {
      // Ignore storage quota errors
    }
  }, [reports]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(notifications));
    } catch {
      // Ignore storage quota errors
    }
  }, [notifications]);

  useEffect(() => {
    try {
      window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // Ignore
    }
  }, [offlineQueue]);

  // Auto-dismiss floating toast after 9 seconds
  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => {
      setActiveToast(null);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [activeToast]);

  const setDuplicateRadiusMeters = (meters: number) => {
    const clamped = Math.max(50, Math.min(1000, meters));
    setDuplicateRadiusMetersState(clamped);
    try {
      window.localStorage.setItem(RADIUS_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore
    }
  };

  const updateAreaSubscription = async (next: AreaSubscription) => {
    setAreaSubscription(next);
    try {
      window.localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }

    const uid = auth.currentUser?.uid;
    if (uid && auth.currentUser?.emailVerified) {
      const subPath = `subscriptions/${uid}`;
      try {
        const ref = doc(db, 'subscriptions', uid);
        const snap = await getDoc(ref);
        await setDoc(
          ref,
          stripUndefined({
            ownerUid: uid,
            city: next.city.slice(0, 80),
            zone: next.zone?.slice(0, 120),
            webPushEnabled: Boolean(next.webPushEnabled),
            telegramOptInLabel: next.telegramOptInLabel?.slice(0, 80),
            createdAt: snap.exists()
              ? snap.data()?.createdAt ?? serverTimestamp()
              : serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, subPath);
      }
    }
  };

  const writeReportToFirestore = async (report: HazardReport): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return false;
    const docPath = `reports/${report.id}`;
    try {
      const cleanBefore = sanitizePhotoForFirestore(report.beforePhoto);
      const cleanAfter = sanitizePhotoForFirestore(report.afterPhoto);
      const payload = stripUndefined({
        ...stripClientSyncMetadata(report),
        reporterUid: user.uid,
        beforePhoto: cleanBefore,
        afterPhoto: cleanAfter,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        citizenPiiProtected: true,
        isDemoData: false,
      });
      await setDoc(doc(db, 'reports', report.id), payload);
      return true;
    } catch (error) {
      console.error('Failed Firestore report create:', error);
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  };

  const writeNotificationToFirestore = async (notif: LocalAreaNotification) => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;
    const notifPath = `notifications/${notif.id}`;
    try {
      const cleanHazard = sanitizePhotoForFirestore(notif.hazardPhoto);
      const cleanProof = sanitizePhotoForFirestore(notif.proofPhoto);
      const payload = stripUndefined({
        id: notif.id,
        reportId: notif.reportId,
        authorUid: user.uid,
        trackingCode: notif.trackingCode,
        kind: notif.kind,
        title: notif.title.slice(0, 160),
        message: notif.message.slice(0, 600),
        category: notif.category,
        categoryVerifiedBySolver: notif.categoryVerifiedBySolver,
        severity: notif.severity,
        status: notif.status,
        state: notif.state,
        city: notif.city,
        zone: notif.zone,
        landmark: notif.landmark,
        safeDistanceMeters: notif.safeDistanceMeters,
        estimatedResolutionTime: notif.estimatedResolutionTime,
        hazardPhoto: cleanHazard,
        proofPhoto: cleanProof,
        citizenPiiProtected: true,
        createdAtIso: notif.createdAt,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'notifications', notif.id), payload);
    } catch (error) {
      console.warn('Notification cloud sync skipped:', error);
    }
  };

  const submitToPublicIntakeEndpoint = async (
    report: HazardReport
  ): Promise<
    | {
        ok: true;
        report: HazardReport;
        notification: LocalAreaNotification;
        persistedToFirestore: boolean;
      }
    | {
        ok: false;
        status: number;
        reason: 'validation' | 'duplicate' | 'rate_limited' | 'network_or_server';
        errorMessage: string;
        duplicate?: DuplicateMatchResult;
      }
  > => {
    try {
      const appCheckToken = await getAppCheckToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (appCheckToken) {
        headers['X-Firebase-AppCheck'] = appCheckToken;
      }
      const resp = await fetch('/api/reports/public', {
        method: 'POST',
        headers,
        body: JSON.stringify(buildPublicIntakePayload(report)),
      });

      const body = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        report?: HazardReport;
        notification?: LocalAreaNotification;
        persistedToFirestore?: boolean;
        reason?: string;
        error?: string;
        duplicate?: DuplicateMatchResult;
      };

      if (!resp.ok || !body.ok || !body.report) {
        if (resp.status === 409) {
          return {
            ok: false,
            status: 409,
            reason: 'duplicate',
            errorMessage: body.error || 'Duplicate hazard already reported in this area.',
            duplicate: body.duplicate,
          };
        }
        if (resp.status === 400 || resp.status === 403 || resp.status === 413) {
          return {
            ok: false,
            status: resp.status,
            reason: 'validation',
            errorMessage: body.error || 'Report payload failed server validation.',
          };
        }
        if (resp.status === 429) {
          return {
            ok: false,
            status: 429,
            reason: 'rate_limited',
            errorMessage:
              body.error || 'Too many submissions right now. Please retry shortly.',
          };
        }
        return {
          ok: false,
          status: resp.status || 503,
          reason: 'network_or_server',
          errorMessage:
            body.error ||
            'Public intake service is temporarily unavailable. You can retry safely.',
        };
      }

      const persistedToFirestore = Boolean(body.persistedToFirestore);
      const normalizedReport: HazardReport = {
        ...body.report,
        syncStatus: persistedToFirestore ? 'synced' : 'pending',
        syncTarget: persistedToFirestore ? 'firestore' : 'server_intake',
        syncError: undefined,
        lastSyncAttemptAt: formatNowIso(),
      };

      return {
        ok: true,
        report: normalizedReport,
        notification: body.notification!,
        persistedToFirestore,
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        reason: 'network_or_server',
        errorMessage:
          err instanceof Error && err.message
            ? `Network request failed: ${err.message}`
            : 'Network request failed while reaching cloud intake.',
      };
    }
  };

  const upsertReportInState = (targetId: string, updated: HazardReport) => {
    reportsRef.current = reportsRef.current.map((r) => (r.id === targetId ? updated : r));
    setReports((prev) => prev.map((r) => (r.id === targetId ? updated : r)));
  };

  const enqueueUniqueReportSync = (report: HazardReport) => {
    const entry: QueuedAction = {
      id: `q-${report.id}`,
      reportId: report.id,
      type: 'create_report',
      payload: report,
      createdAt: formatNowIso(),
    };
    const nextQueue = [
      ...offlineQueueRef.current.filter((q) => q.reportId !== report.id),
      entry,
    ];
    offlineQueueRef.current = nextQueue;
    setOfflineQueue(nextQueue);
  };

  const removeQueuedReportSync = (reportId: string) => {
    const nextQueue = offlineQueueRef.current.filter((q) => q.reportId !== reportId);
    offlineQueueRef.current = nextQueue;
    setOfflineQueue(nextQueue);
  };

  const syncBaselineToCloud = async (): Promise<number> => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return 0;
    let count = 0;
    for (const rep of INITIAL_DEMO_REPORTS) {
      try {
        const ref = doc(db, 'reports', rep.id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await writeReportToFirestore({ ...rep, reporterUid: user.uid });
          count += 1;
        }
      } catch {
        // Continue syncing remaining items
      }
    }
    return count;
  };

  const retryReportSync = async (reportId: string): Promise<RetryReportSyncResult> => {
    const target = reportsRef.current.find((r) => r.id === reportId);
    if (!target) {
      return {
        ok: false,
        syncStatus: 'failed',
        syncedToCloud: false,
        errorMessage: 'Report not found.',
      };
    }

    if (target.syncStatus === 'synced' && target.syncTarget === 'firestore') {
      return {
        ok: true,
        report: target,
        syncStatus: 'synced',
        syncedToCloud: true,
      };
    }

    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (!isOnline) {
      return {
        ok: false,
        report: target,
        syncStatus: 'queued_offline',
        syncedToCloud: false,
        errorMessage: 'Device is still offline. Sync will resume when connection returns.',
      };
    }

    const attemptAt = formatNowIso();
    const isVerified = Boolean(auth.currentUser?.emailVerified);
    const syncingReport: HazardReport = {
      ...target,
      syncStatus: 'syncing',
      syncTarget: isVerified ? 'firestore' : 'server_intake',
      syncError: undefined,
      lastSyncAttemptAt: attemptAt,
    };
    upsertReportInState(reportId, syncingReport);

    if (isVerified) {
      try {
        await writeReportToFirestore(syncingReport);
        const confirmed: HazardReport = {
          ...syncingReport,
          reporterUid: auth.currentUser?.uid,
          isDemoData: false,
          syncStatus: 'synced',
          syncTarget: 'firestore',
          syncError: undefined,
          lastSyncAttemptAt: formatNowIso(),
        };
        upsertReportInState(reportId, confirmed);
        removeQueuedReportSync(reportId);
        return {
          ok: true,
          report: confirmed,
          syncStatus: 'synced',
          syncedToCloud: true,
        };
      } catch (err) {
        const errorMessage = extractSyncErrorMessage(err);
        const failed: HazardReport = {
          ...syncingReport,
          syncStatus: 'failed',
          syncTarget: 'firestore',
          syncError: errorMessage,
          lastSyncAttemptAt: formatNowIso(),
        };
        upsertReportInState(reportId, failed);
        enqueueUniqueReportSync(failed);
        return {
          ok: false,
          report: failed,
          syncStatus: 'failed',
          syncedToCloud: false,
          errorMessage,
        };
      }
    }

    const intakeRes = await submitToPublicIntakeEndpoint(syncingReport);
    if (intakeRes.ok) {
      upsertReportInState(reportId, intakeRes.report);
      removeQueuedReportSync(reportId);
      setLastCreatedTrackingCode((prev) =>
        prev === target.trackingCode ? intakeRes.report.trackingCode : prev
      );
      return {
        ok: true,
        report: intakeRes.report,
        syncStatus: intakeRes.report.syncStatus ?? 'pending',
        syncedToCloud: intakeRes.persistedToFirestore,
      };
    }

    const failedReport: HazardReport = {
      ...syncingReport,
      syncStatus: 'failed',
      syncTarget: 'server_intake',
      syncError: intakeRes.errorMessage,
      lastSyncAttemptAt: formatNowIso(),
    };
    upsertReportInState(reportId, failedReport);
    if (intakeRes.reason === 'network_or_server' || intakeRes.reason === 'rate_limited') {
      enqueueUniqueReportSync(failedReport);
    }
    return {
      ok: false,
      report: failedReport,
      syncStatus: 'failed',
      syncedToCloud: false,
      errorMessage: intakeRes.errorMessage,
    };
  };

  const flushOfflineQueue = async (): Promise<number> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
    const queueSnapshot = offlineQueueRef.current;
    if (queueSnapshot.length === 0) return 0;

    let flushed = 0;
    const remaining: QueuedAction[] = [];

    for (const item of queueSnapshot) {
      try {
        if (item.type === 'create_report') {
          const rep = item.payload as HazardReport;
          const liveVersion = reportsRef.current.find((r) => r.id === rep.id) ?? rep;

          if (auth.currentUser?.emailVerified) {
            await writeReportToFirestore(liveVersion);
            const confirmed: HazardReport = {
              ...liveVersion,
              reporterUid: auth.currentUser.uid,
              isDemoData: false,
              syncStatus: 'synced',
              syncTarget: 'firestore',
              syncError: undefined,
              lastSyncAttemptAt: formatNowIso(),
            };
            upsertReportInState(liveVersion.id, confirmed);
            flushed += 1;
          } else {
            const intakeRes = await submitToPublicIntakeEndpoint(liveVersion);
            if (intakeRes.ok) {
              upsertReportInState(liveVersion.id, intakeRes.report);
              setLastCreatedTrackingCode((prev) =>
                prev === liveVersion.trackingCode ? intakeRes.report.trackingCode : prev
              );
              flushed += 1;
            } else if (intakeRes.reason === 'duplicate' || intakeRes.reason === 'validation') {
              upsertReportInState(liveVersion.id, {
                ...liveVersion,
                syncStatus: 'failed',
                syncTarget: 'server_intake',
                syncError: intakeRes.errorMessage,
                lastSyncAttemptAt: formatNowIso(),
              });
            } else {
              upsertReportInState(liveVersion.id, {
                ...liveVersion,
                syncStatus: 'failed',
                syncTarget: 'server_intake',
                syncError: intakeRes.errorMessage,
                lastSyncAttemptAt: formatNowIso(),
              });
              remaining.push(item);
            }
          }
        } else if (item.type === 'field_clearance') {
          if (!auth.currentUser?.emailVerified) {
            remaining.push(item);
            continue;
          }
          const p = item.payload as {
            reportId: string;
            assignedTeamId: string;
            checklist: FieldSafetyChecklist;
            fieldNotes: string;
            afterPhoto?: EvidencePhoto;
            timeline: HazardReport['timeline'];
          };
          await updateDoc(
            doc(db, 'reports', p.reportId),
            stripUndefined({
              assignedTeamId: p.assignedTeamId,
              status: 'field_cleared_pending_verification',
              fieldChecklist: p.checklist,
              fieldNotes: p.fieldNotes,
              afterPhoto: sanitizePhotoForFirestore(p.afterPhoto),
              timeline: p.timeline,
              updatedAt: serverTimestamp(),
            })
          );
          flushed += 1;
        }
      } catch {
        remaining.push(item);
      }
    }

    offlineQueueRef.current = remaining;
    setOfflineQueue(remaining);
    return flushed;
  };

  useEffect(() => {
    const onOnline = () => {
      void flushOfflineQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  });

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const failedSyncCount = useMemo(
    () => reports.filter((r) => r.syncStatus === 'failed').length,
    [reports]
  );

  const value = useMemo<ReportContextValue>(() => {
    const pushNotification = (
      notif: LocalAreaNotification,
      opts?: { skipFirestore?: boolean }
    ) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 50));
      setActiveToast(notif);
      void dispatchRealNotifications(notif, areaSubscription);
      if (!opts?.skipFirestore) {
        void writeNotificationToFirestore(notif);
      }
    };

    return {
      reports,
      cloudConnected,
      cloudReportCount: cloudReports.length,
      syncBaselineToCloud,
      lastCreatedTrackingCode,
      notifications,
      unreadCount,
      selectedAlertArea,
      setSelectedAlertArea,
      areaSubscription,
      updateAreaSubscription,
      duplicateRadiusMeters,
      setDuplicateRadiusMeters,
      offlineQueueCount: offlineQueue.length,
      failedSyncCount,
      flushOfflineQueue,
      retryReportSync,
      isAlertBoxOpen,
      openAlertBox: (areaFilter?: string) => {
        if (areaFilter) setSelectedAlertArea(areaFilter);
        setIsAlertBoxOpen(true);
      },
      closeAlertBox: () => setIsAlertBoxOpen(false),
      activeToast,
      dismissToast: () => setActiveToast(null),
      markNotificationRead: (notifId: string) => {
        setNotifications((prev) =>
          prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
        );
      },
      markAllNotificationsRead: () => {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      },
      confirmedDuplicateIds,
      getAll: () => reports,
      getByTrackingCode: (code: string) => {
        const normalized = code.trim().toUpperCase();
        return reports.find((r) => r.trackingCode.toUpperCase() === normalized);
      },
      findDuplicateReport: (candidate: DuplicateCheckCandidate) => {
        return findDuplicateHazardReport(reports, candidate, duplicateRadiusMeters);
      },
      confirmDuplicateSighting: (reportId: string) => {
        if (confirmedDuplicateIds.includes(reportId)) {
          return { ok: false, alreadyConfirmed: true };
        }
        const target = reports.find((r) => r.id === reportId);
        if (!target) return { ok: false, alreadyConfirmed: false };

        const now = formatNowIso();
        const nextCount = (target.duplicateConfirmations ?? 0) + 1;
        const nextTimeline = [
          ...target.timeline,
          {
            id: `ev-${Date.now()}`,
            timestamp: now,
            actorRole: 'Citizen' as const,
            actorLabel: 'Community Witness',
            action: 'Duplicate Report Merged (+1 Confirmation)',
            note: `Another local citizen spotted this same active hazard. Merged into existing report (${nextCount} additional confirmation${nextCount === 1 ? '' : 's'}) to prevent duplicate entries.`,
          },
        ].slice(-30);

        setConfirmedDuplicateIds((prev) => [...prev, reportId]);
        setReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? {
                  ...r,
                  duplicateConfirmations: nextCount,
                  updatedAt: now,
                  timeline: nextTimeline,
                }
              : r
          )
        );

        if (auth.currentUser?.emailVerified && cloudReports.some((c) => c.id === reportId)) {
          void updateDoc(doc(db, 'reports', reportId), {
            duplicateConfirmations: nextCount,
            timeline: nextTimeline,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }

        return { ok: true, alreadyConfirmed: false };
      },
      createReport: async (input: CreateReportInput): Promise<CreateReportResult> => {
        const now = formatNowIso();
        const currentReports = reportsRef.current;
        const zoneMeta = BHILAI_ZONES.find((z) => z.name === input.zone);
        const isBhilai = input.city.trim().toLowerCase() === 'bhilai';
        const resolvedLat =
          isBhilai && zoneMeta
            ? Number((zoneMeta.demoLat + (input.yPct - 50) * 0.0002).toFixed(4))
            : Number(input.lat.toFixed(4));
        const resolvedLng =
          isBhilai && zoneMeta
            ? Number((zoneMeta.demoLng + (input.xPct - 50) * 0.0002).toFixed(4))
            : Number(input.lng.toFixed(4));

        const duplicateMatch = findDuplicateHazardReport(
          currentReports,
          {
            category: input.category,
            city: input.city,
            zone: input.zone,
            pinCode: input.pinCode,
            landmark: input.landmark,
            assetId: input.assetId,
            lat: resolvedLat,
            lng: resolvedLng,
            xPct: input.xPct,
            yPct: input.yPct,
          },
          duplicateRadiusMeters
        );

        if (duplicateMatch) {
          return {
            ok: false,
            reason: 'duplicate',
            duplicate: duplicateMatch,
            errorMessage: `Duplicate prevented: ${duplicateMatch.reason} Existing Tracking ID: ${duplicateMatch.report.trackingCode}.`,
          };
        }

        const { id, trackingCode } = nextLocalIdentifiers(currentReports, input.city);
        const safeDist = HAZARD_CATEGORIES[input.category].safeDistanceMeters;
        const suggestedTeam = suggestUnitForZone(input.zone);
        const slaDueAt = computeSlaDueAt(now, input.severity);
        const isOnline = typeof navigator === 'undefined' || navigator.onLine;
        const isVerifiedUser = Boolean(auth.currentUser?.emailVerified);

        const initialSyncStatus: ReportSyncStatus = isOnline ? 'syncing' : 'queued_offline';
        const initialSyncTarget = isOnline
          ? isVerifiedUser
            ? 'firestore'
            : 'server_intake'
          : 'local_only';

        const draftReport: HazardReport = {
          id,
          trackingCode,
          reporterUid: auth.currentUser?.uid,
          category: input.category,
          severity: input.severity,
          status: 'submitted',
          state: input.state.trim(),
          city: input.city.trim(),
          pinCode: input.pinCode?.trim() || undefined,
          zone: input.zone.trim() || input.city.trim(),
          landmark: input.landmark.trim(),
          assetId: input.assetId?.trim().toUpperCase() || undefined,
          locationSource: input.locationSource,
          coordinates: {
            xPct: input.xPct,
            yPct: input.yPct,
            demoLat: resolvedLat,
            demoLng: resolvedLng,
          },
          description: input.description.trim(),
          distanceObservedMeters: Math.max(10, input.distanceObservedMeters),
          beforePhoto: input.beforePhoto,
          aiTriageSummary: input.aiTriageSummary,
          slaDueAt,
          assignedTeamId: suggestedTeam,
          reportedAt: now,
          updatedAt: now,
          timeline: [
            {
              id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: now,
              actorRole: 'Citizen',
              actorLabel: isVerifiedUser ? 'Verified Citizen Report' : 'Anonymous Citizen Report',
              action: 'Report Submitted & Local Area Alerted',
              note: `Observed from ${Math.max(10, input.distanceObservedMeters)}m distance.${
                input.assetId ? ` Asset QR: ${input.assetId}.` : ''
              }${input.beforePhoto ? ' Hazard photo shared in local area alerts.' : ''} Suggested zone unit: ${suggestedTeam}.`,
            },
          ],
          citizenPiiProtected: true,
          isDemoData: false,
          syncStatus: initialSyncStatus,
          syncTarget: initialSyncTarget,
          lastSyncAttemptAt: now,
        };

        reportsRef.current = [draftReport, ...reportsRef.current];
        setReports((prev) => [draftReport, ...prev]);

        const buildLocalNotif = (rep: HazardReport): LocalAreaNotification => ({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          reportId: rep.id,
          trackingCode: rep.trackingCode,
          kind: 'hazard_reported',
          title: `New Hazard Alert in ${rep.zone}, ${rep.city}`,
          message: `${HAZARD_CATEGORIES[rep.category].label}: ${rep.description} Stay at least ${safeDist}m away from ${rep.landmark}.`,
          category: rep.category,
          categoryVerifiedBySolver: false,
          severity: rep.severity,
          status: rep.status,
          state: rep.state,
          city: rep.city,
          zone: rep.zone,
          landmark: rep.landmark,
          safeDistanceMeters: safeDist,
          hazardPhoto: rep.beforePhoto,
          createdAt: rep.reportedAt,
          isRead: false,
        });

        // 1. Offline mode: queue locally & never mark synced
        if (!isOnline) {
          setLastCreatedTrackingCode(draftReport.trackingCode);
          enqueueUniqueReportSync(draftReport);
          pushNotification(buildLocalNotif(draftReport), { skipFirestore: true });
          return {
            ok: true,
            report: draftReport,
            syncStatus: 'queued_offline',
            syncedToCloud: false,
            queuedOffline: true,
          };
        }

        // 2. Verified Google User online: await Firestore confirmation before marking synced
        if (isVerifiedUser) {
          setLastCreatedTrackingCode(draftReport.trackingCode);
          try {
            await writeReportToFirestore(draftReport);
            const syncedReport: HazardReport = {
              ...draftReport,
              syncStatus: 'synced',
              syncTarget: 'firestore',
              syncError: undefined,
              lastSyncAttemptAt: formatNowIso(),
            };
            upsertReportInState(draftReport.id, syncedReport);
            pushNotification(buildLocalNotif(syncedReport));
            return {
              ok: true,
              report: syncedReport,
              syncStatus: 'synced',
              syncedToCloud: true,
              queuedOffline: false,
            };
          } catch (err) {
            const errorMessage = extractSyncErrorMessage(err);
            const failedReport: HazardReport = {
              ...draftReport,
              syncStatus: 'failed',
              syncTarget: 'firestore',
              syncError: errorMessage,
              lastSyncAttemptAt: formatNowIso(),
            };
            upsertReportInState(draftReport.id, failedReport);
            enqueueUniqueReportSync(failedReport);
            pushNotification(buildLocalNotif(failedReport), { skipFirestore: true });
            return {
              ok: true,
              report: failedReport,
              syncStatus: 'failed',
              syncedToCloud: false,
              queuedOffline: false,
              errorMessage,
            };
          }
        }

        // 3. Anonymous Citizen online: validate & submit via backend /api/reports/public
        const intakeRes = await submitToPublicIntakeEndpoint(draftReport);
        if (!intakeRes.ok) {
          if (intakeRes.reason === 'validation') {
            reportsRef.current = reportsRef.current.filter((r) => r.id !== draftReport.id);
            setReports((prev) => prev.filter((r) => r.id !== draftReport.id));
            return {
              ok: false,
              reason: 'validation',
              errorMessage: intakeRes.errorMessage,
            };
          }

          if (intakeRes.reason === 'duplicate') {
            reportsRef.current = reportsRef.current.filter((r) => r.id !== draftReport.id);
            setReports((prev) => prev.filter((r) => r.id !== draftReport.id));
            if (intakeRes.duplicate?.report) {
              const serverDup = intakeRes.duplicate.report;
              setReports((prev) =>
                prev.some((r) => r.id === serverDup.id) ? prev : [serverDup, ...prev]
              );
            }
            return {
              ok: false,
              reason: 'duplicate',
              duplicate: intakeRes.duplicate,
              errorMessage: intakeRes.errorMessage,
            };
          }

          const failedReport: HazardReport = {
            ...draftReport,
            syncStatus: 'failed',
            syncTarget: 'server_intake',
            syncError: intakeRes.errorMessage,
            lastSyncAttemptAt: formatNowIso(),
          };
          upsertReportInState(draftReport.id, failedReport);
          enqueueUniqueReportSync(failedReport);
          setLastCreatedTrackingCode(failedReport.trackingCode);
          pushNotification(buildLocalNotif(failedReport), { skipFirestore: true });
          return {
            ok: true,
            report: failedReport,
            syncStatus: 'failed',
            syncedToCloud: false,
            queuedOffline: false,
            errorMessage: intakeRes.errorMessage,
          };
        }

        const confirmedReport = intakeRes.report;
        upsertReportInState(draftReport.id, confirmedReport);
        setLastCreatedTrackingCode(confirmedReport.trackingCode);
        pushNotification(intakeRes.notification || buildLocalNotif(confirmedReport), {
          skipFirestore: true,
        });

        const finalSyncStatus =
          confirmedReport.syncStatus ??
          (intakeRes.persistedToFirestore ? 'synced' : 'pending');

        return {
          ok: true,
          report: confirmedReport,
          syncStatus: finalSyncStatus,
          syncedToCloud: intakeRes.persistedToFirestore,
          queuedOffline: false,
        };
      },
      triageAndDispatch: (reportId, severity, teamId, adminLabel, note, options) => {
        const now = formatNowIso();
        const existing = reports.find((r) => r.id === reportId);
        if (!existing) return;

        const nextCategory = options?.category ?? existing.category;
        const eta = options?.estimatedResolutionTime?.trim() || existing.estimatedResolutionTime;
        const advisory = options?.solverAdvisoryNote?.trim() || existing.solverAdvisoryNote;
        const nextStatus =
          existing.status === 'resolved'
            ? 'resolved'
            : teamId
              ? 'dispatched'
              : 'triaged';
        const safeDist = HAZARD_CATEGORIES[nextCategory].safeDistanceMeters;
        const nextTimeline = [
          ...existing.timeline,
          {
            id: `ev-${Date.now()}`,
            timestamp: now,
            actorRole: 'Operations Admin' as const,
            actorLabel: adminLabel,
            action: teamId
              ? `Category Confirmed (${HAZARD_CATEGORIES[nextCategory].shortLabel}) & Dispatched`
              : `Category Confirmed & Triaged (${severity})`,
            note: `${note.trim() || 'Reviewed in operations queue.'}${
              eta ? ` Estimated solve time: ${eta}.` : ''
            }`,
          },
        ].slice(-30);

        setReports((prev) =>
          prev.map((report) =>
            report.id === reportId
              ? {
                  ...report,
                  category: nextCategory,
                  categoryVerifiedBySolver: true,
                  severity,
                  assignedTeamId: teamId || report.assignedTeamId,
                  status: nextStatus,
                  estimatedResolutionTime: eta,
                  solverAdvisoryNote: advisory,
                  updatedAt: now,
                  timeline: nextTimeline,
                }
              : report
          )
        );

        if (auth.currentUser?.emailVerified && cloudReports.some((c) => c.id === reportId)) {
          void updateDoc(
            doc(db, 'reports', reportId),
            stripUndefined({
              category: nextCategory,
              categoryVerifiedBySolver: true,
              severity,
              assignedTeamId: teamId || existing.assignedTeamId,
              status: nextStatus,
              estimatedResolutionTime: eta,
              solverAdvisoryNote: advisory,
              timeline: nextTimeline,
              updatedAt: serverTimestamp(),
            })
          ).catch(() => {});
        }

        pushNotification({
          id: `notif-${Date.now()}`,
          reportId: existing.id,
          trackingCode: existing.trackingCode,
          kind: 'crew_eta_update',
          title: `Crew ETA (${eta || 'Dispatched'}) · ${existing.zone}, ${existing.city}`,
          message: `Problem category identified as ${HAZARD_CATEGORIES[nextCategory].label}.${
            eta ? ` Estimated solve time: ${eta}.` : ''
          } ${advisory || `Please stay ${safeDist}m+ away from ${existing.landmark}.`}`,
          category: nextCategory,
          categoryVerifiedBySolver: true,
          severity,
          status: nextStatus,
          state: existing.state,
          city: existing.city,
          zone: existing.zone,
          landmark: existing.landmark,
          safeDistanceMeters: safeDist,
          estimatedResolutionTime: eta,
          hazardPhoto: existing.beforePhoto,
          createdAt: now,
          isRead: false,
        });
      },
      updateSolverAssessment: (
        reportId,
        category,
        estimatedResolutionTime,
        solverAdvisoryNote,
        actorLabel
      ) => {
        const now = formatNowIso();
        const existing = reports.find((r) => r.id === reportId);
        if (!existing) return;

        const cleanEta = estimatedResolutionTime.trim();
        const cleanAdvisory = solverAdvisoryNote.trim();
        const safeDist = HAZARD_CATEGORIES[category].safeDistanceMeters;
        const nextTimeline = [
          ...existing.timeline,
          {
            id: `ev-${Date.now()}`,
            timestamp: now,
            actorRole: 'Field Team' as const,
            actorLabel,
            action: `Solver Identified Category & Shared ETA (~${cleanEta})`,
            note: `Category confirmed as ${HAZARD_CATEGORIES[category].label}. Estimated solve time: ${cleanEta}.${
              cleanAdvisory ? ` Local advisory: ${cleanAdvisory}` : ''
            }`,
          },
        ].slice(-30);

        setReports((prev) =>
          prev.map((report) =>
            report.id === reportId
              ? {
                  ...report,
                  category,
                  categoryVerifiedBySolver: true,
                  estimatedResolutionTime: cleanEta,
                  solverAdvisoryNote: cleanAdvisory || report.solverAdvisoryNote,
                  updatedAt: now,
                  timeline: nextTimeline,
                }
              : report
          )
        );

        if (auth.currentUser?.emailVerified && cloudReports.some((c) => c.id === reportId)) {
          void updateDoc(
            doc(db, 'reports', reportId),
            stripUndefined({
              category,
              categoryVerifiedBySolver: true,
              estimatedResolutionTime: cleanEta,
              solverAdvisoryNote: cleanAdvisory || existing.solverAdvisoryNote,
              timeline: nextTimeline,
              updatedAt: serverTimestamp(),
            })
          ).catch(() => {});
        }

        pushNotification({
          id: `notif-${Date.now()}`,
          reportId: existing.id,
          trackingCode: existing.trackingCode,
          kind: 'crew_eta_update',
          title: `Solver ETA (${cleanEta}) · ${existing.zone}, ${existing.city}`,
          message: `Field solver confirmed problem category: ${HAZARD_CATEGORIES[category].label}. Estimated time to solve: ${cleanEta}. ${
            cleanAdvisory || `Residents are advised to stay ${safeDist}m+ clear of ${existing.landmark}.`
          }`,
          category,
          categoryVerifiedBySolver: true,
          severity: existing.severity,
          status: existing.status,
          state: existing.state,
          city: existing.city,
          zone: existing.zone,
          landmark: existing.landmark,
          safeDistanceMeters: safeDist,
          estimatedResolutionTime: cleanEta,
          hazardPhoto: existing.beforePhoto,
          createdAt: now,
          isRead: false,
        });
      },
      submitFieldClearance: (
        reportId,
        teamId,
        teamLabel,
        checklist,
        fieldNotes,
        afterPhoto
      ) => {
        const now = formatNowIso();
        const existing = reports.find((r) => r.id === reportId);
        if (!existing || existing.status === 'resolved') return;

        const finalAfterPhoto = afterPhoto ?? existing.afterPhoto;
        const safeDist = HAZARD_CATEGORIES[existing.category].safeDistanceMeters;
        const nextTimeline = [
          ...existing.timeline,
          {
            id: `ev-${Date.now()}`,
            timestamp: now,
            actorRole: 'Field Team' as const,
            actorLabel: teamLabel,
            action: 'Field Clearance Submitted',
            note: `${
              fieldNotes.trim() ||
              'Field safety checklist completed. Pending authorized verification before closure.'
            }${finalAfterPhoto ? ' After-resolution photo attached.' : ''}`,
          },
        ].slice(-30);

        setReports((prev) =>
          prev.map((report) =>
            report.id === reportId
              ? {
                  ...report,
                  assignedTeamId: teamId,
                  status: 'field_cleared_pending_verification',
                  fieldChecklist: checklist,
                  fieldNotes: fieldNotes.trim(),
                  afterPhoto: finalAfterPhoto,
                  updatedAt: now,
                  timeline: nextTimeline,
                }
              : report
          )
        );

        const isOnline = typeof navigator === 'undefined' || navigator.onLine;
        if (!isOnline) {
          setOfflineQueue((prev) => [
            ...prev,
            {
              id: `q-clr-${Date.now()}`,
              type: 'field_clearance',
              payload: {
                reportId,
                assignedTeamId: teamId,
                checklist,
                fieldNotes: fieldNotes.trim(),
                afterPhoto: finalAfterPhoto,
                timeline: nextTimeline,
              },
              createdAt: now,
            },
          ]);
        } else if (auth.currentUser?.emailVerified && cloudReports.some((c) => c.id === reportId)) {
          void updateDoc(
            doc(db, 'reports', reportId),
            stripUndefined({
              assignedTeamId: teamId,
              status: 'field_cleared_pending_verification',
              fieldChecklist: checklist,
              fieldNotes: fieldNotes.trim(),
              afterPhoto: sanitizePhotoForFirestore(finalAfterPhoto),
              timeline: nextTimeline,
              updatedAt: serverTimestamp(),
            })
          ).catch(() => {});
        }

        pushNotification({
          id: `notif-${Date.now()}`,
          reportId: existing.id,
          trackingCode: existing.trackingCode,
          kind: 'field_cleared',
          title: `Repair Completed (Final Check) · ${existing.zone}, ${existing.city}`,
          message: `${teamLabel} completed site repair near ${existing.landmark} and uploaded an After photo. Awaiting supervisor sign-off before reopening area.`,
          category: existing.category,
          categoryVerifiedBySolver: existing.categoryVerifiedBySolver ?? true,
          severity: existing.severity,
          status: 'field_cleared_pending_verification',
          state: existing.state,
          city: existing.city,
          zone: existing.zone,
          landmark: existing.landmark,
          safeDistanceMeters: safeDist,
          estimatedResolutionTime: existing.estimatedResolutionTime,
          hazardPhoto: existing.beforePhoto,
          proofPhoto: finalAfterPhoto,
          createdAt: now,
          isRead: false,
        });
      },
      authorizeResolution: (reportId, verifierName, verifierBadgeId, verificationNotes) => {
        const target = reports.find((r) => r.id === reportId);
        if (!target) return { ok: false, reason: 'Report not found.' };
        if (target.status !== 'field_cleared_pending_verification') {
          return {
            ok: false,
            reason:
              'Field Team safety clearance must be submitted before an authorized verifier can mark this report resolved.',
          };
        }
        const checklist = target.fieldChecklist;
        if (
          !checklist ||
          !checklist.perimeterCordoned ||
          !checklist.visualHazardDocumented ||
          !checklist.publicDistanceMaintained ||
          !checklist.utilityAuthorityNotified
        ) {
          return {
            ok: false,
            reason: 'All four field safety checklist items must be confirmed prior to resolution.',
          };
        }
        if (!verifierName.trim() || !verifierBadgeId.trim()) {
          return {
            ok: false,
            reason: 'Authorized verifier name and verification ID are required.',
          };
        }

        const now = formatNowIso();
        const safeDist = HAZARD_CATEGORIES[target.category].safeDistanceMeters;
        const verRecord = {
          verifierName: verifierName.trim(),
          verifierBadgeId: verifierBadgeId.trim().toUpperCase(),
          verifiedAt: now,
          verificationNotes: verificationNotes.trim(),
        };
        const nextTimeline = [
          ...target.timeline,
          {
            id: `ev-${Date.now()}`,
            timestamp: now,
            actorRole: 'Authorized Verifier' as const,
            actorLabel: `${verifierName.trim()} (${verifierBadgeId.trim().toUpperCase()})`,
            action: 'Verified & Resolved',
            note:
              verificationNotes.trim() ||
              'Authorized verification completed following field safety checklist.',
          },
        ].slice(-30);

        setReports((prev) =>
          prev.map((report) =>
            report.id === reportId
              ? {
                  ...report,
                  status: 'resolved',
                  updatedAt: now,
                  verificationRecord: verRecord,
                  timeline: nextTimeline,
                }
              : report
          )
        );

        if (auth.currentUser?.emailVerified && cloudReports.some((c) => c.id === reportId)) {
          void updateDoc(doc(db, 'reports', reportId), {
            status: 'resolved',
            verificationRecord: verRecord,
            timeline: nextTimeline,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }

        pushNotification({
          id: `notif-${Date.now()}`,
          reportId: target.id,
          trackingCode: target.trackingCode,
          kind: 'problem_solved',
          title: `Problem Solved & Verified Safe · ${target.zone}, ${target.city}`,
          message: `Good news: The ${HAZARD_CATEGORIES[target.category].label.toLowerCase()} near ${target.landmark} is completely resolved and verified safe by ${verifierName.trim()}. See Before & After proof photos attached.`,
          category: target.category,
          categoryVerifiedBySolver: true,
          severity: target.severity,
          status: 'resolved',
          state: target.state,
          city: target.city,
          zone: target.zone,
          landmark: target.landmark,
          safeDistanceMeters: safeDist,
          estimatedResolutionTime: target.estimatedResolutionTime,
          hazardPhoto: target.beforePhoto,
          proofPhoto: target.afterPhoto,
          createdAt: now,
          isRead: false,
        });

        return { ok: true };
      },
      submitCitizenFeedback: (reportId, rating, comment) => {
        const target = reports.find((r) => r.id === reportId);
        if (!target || target.status !== 'resolved') {
          return { ok: false, reason: 'Feedback opens after the repair is verified resolved.' };
        }
        const feedback: CitizenFeedback = {
          rating: Math.max(1, Math.min(5, Math.round(rating))),
          comment: comment?.trim().slice(0, 280) || undefined,
          submittedAt: formatNowIso(),
          authorUid: auth.currentUser?.uid,
        };
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, citizenFeedback: feedback } : r))
        );

        if (auth.currentUser?.emailVerified && cloudReports.some((c) => c.id === reportId)) {
          void updateDoc(
            doc(db, 'reports', reportId),
            stripUndefined({
              citizenFeedback: feedback,
              updatedAt: serverTimestamp(),
            })
          ).catch(() => {});
        }

        return { ok: true };
      },
      resetDemoReports: () => {
        setReports(INITIAL_DEMO_REPORTS);
        setNotifications(buildInitialNotifications());
        setLastCreatedTrackingCode(null);
        setConfirmedDuplicateIds([]);
        setActiveToast(null);
      },
    };
  }, [
    reports,
    cloudConnected,
    cloudReports,
    lastCreatedTrackingCode,
    notifications,
    unreadCount,
    selectedAlertArea,
    areaSubscription,
    duplicateRadiusMeters,
    offlineQueue,
    failedSyncCount,
    isAlertBoxOpen,
    activeToast,
    confirmedDuplicateIds,
    session.uid,
  ]);

  return <ReportContext.Provider value={value}>{children}</ReportContext.Provider>;
}

export function useReports(): ReportContextValue {
  const ctx = useContext(ReportContext);
  if (!ctx) throw new Error('useReports must be used within ReportProvider');
  return ctx;
}
