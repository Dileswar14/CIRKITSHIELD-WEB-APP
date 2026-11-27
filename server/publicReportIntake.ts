import crypto from 'node:crypto';
import express, { Request, Response, Router } from 'express';
import { BHILAI_ZONES, HAZARD_CATEGORIES } from '../src/data/bhilaiSeedData.ts';
import { findDuplicateHazardReport } from '../src/services/duplicateDetection.ts';
import { computeSlaDueAt, suggestUnitForZone } from '../src/services/slaAndExport.ts';
import {
  AiTriageSummary,
  EvidencePhoto,
  HazardCategory,
  HazardReport,
  HazardSeverity,
  LocalAreaNotification,
  LocationInputMethod,
} from '../src/types/hazard.ts';

const VALID_CATEGORIES = new Set<HazardCategory>([
  'broken_wire',
  'transformer_fault',
  'waterlogging_electrical',
  'exposed_sparking_cable',
  'damaged_pole',
]);

const VALID_SEVERITIES = new Set<HazardSeverity>(['critical', 'high', 'medium', 'low']);

const VALID_LOCATION_SOURCES = new Set<LocationInputMethod>([
  'manual',
  'pincode',
  'gps',
  'pilot_preset',
  'qr_asset',
  'whatsapp_bot',
]);

const VALID_PHOTO_SOURCES = new Set<EvidencePhoto['source']>([
  'live_camera',
  'file_upload',
  'demo_sample',
]);

const MAX_PHOTO_DATAURL_LEN = 260_000;

export interface PublicReportValidationResult {
  valid: true;
  sanitized: {
    category: HazardCategory;
    severity: HazardSeverity;
    state: string;
    city: string;
    pinCode?: string;
    zone: string;
    landmark: string;
    assetId?: string;
    locationSource: LocationInputMethod;
    coordinates: {
      xPct: number;
      yPct: number;
      demoLat: number;
      demoLng: number;
    };
    description: string;
    distanceObservedMeters: number;
    beforePhoto?: EvidencePhoto;
    aiTriageSummary?: AiTriageSummary;
  };
}

export interface PublicReportValidationError {
  valid: false;
  status: number;
  error: string;
  fieldErrors?: Record<string, string>;
}

function stripUnsafeText(input: string, maxLen: number): string {
  const withoutTags = input.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  // Redact accidental email addresses and 10-digit Indian phone numbers from public fields
  const redacted = withoutTags
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[redacted-phone]');
  return redacted.slice(0, maxLen);
}

export function validateAndSanitizePublicReport(
  rawBody: unknown
): PublicReportValidationResult | PublicReportValidationError {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      valid: false,
      status: 400,
      error: 'Request payload must be a JSON object.',
    };
  }

  const body = rawBody as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  // Block privilege / identity / verification spoofing attempts explicitly
  if (
    'role' in body ||
    'isAdmin' in body ||
    'verificationRecord' in body ||
    'fieldChecklist' in body ||
    'assignedTeamId' in body ||
    'citizenPiiProtected' in body && body.citizenPiiProtected === false
  ) {
    return {
      valid: false,
      status: 403,
      error:
        'Public callers cannot assert staff roles, verification records, or override privacy protections.',
    };
  }

  if ('status' in body && body.status !== undefined && body.status !== 'submitted') {
    return {
      valid: false,
      status: 403,
      error: 'Public hazard reports must enter as submitted.',
    };
  }

  if (
    'reporterUid' in body &&
    body.reporterUid !== undefined &&
    body.reporterUid !== null &&
    body.reporterUid !== ''
  ) {
    return {
      valid: false,
      status: 403,
      error: 'Public callers cannot supply a custom reporterUid.',
    };
  }

  const category = body.category as HazardCategory;
  if (!VALID_CATEGORIES.has(category)) {
    fieldErrors.category = 'Invalid or missing electrical hazard category.';
  }

  const severity = body.severity as HazardSeverity;
  if (!VALID_SEVERITIES.has(severity)) {
    fieldErrors.severity = 'Invalid or missing hazard severity.';
  }

  const rawState = typeof body.state === 'string' ? stripUnsafeText(body.state, 80) : '';
  if (rawState.length < 2) {
    fieldErrors.state = 'State must be between 2 and 80 characters.';
  }

  const rawCity = typeof body.city === 'string' ? stripUnsafeText(body.city, 80) : '';
  if (rawCity.length < 2) {
    fieldErrors.city = 'City or district must be between 2 and 80 characters.';
  }

  const rawZone = typeof body.zone === 'string' ? stripUnsafeText(body.zone, 120) : '';
  if (rawZone.length < 2) {
    fieldErrors.zone = 'Locality, ward, or sector must be between 2 and 120 characters.';
  }

  const rawLandmark =
    typeof body.landmark === 'string' ? stripUnsafeText(body.landmark, 200) : '';
  if (rawLandmark.length < 3) {
    fieldErrors.landmark = 'Landmark must be between 3 and 200 characters.';
  }

  const rawDescription =
    typeof body.description === 'string' ? stripUnsafeText(body.description, 1000) : '';
  if (rawDescription.length < 10) {
    fieldErrors.description = 'Visual description must be at least 10 characters.';
  }

  let pinCode: string | undefined;
  if (typeof body.pinCode === 'string' && body.pinCode.trim().length > 0) {
    const cleanPin = body.pinCode.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      fieldErrors.pinCode = 'Indian PIN code must be exactly 6 digits.';
    } else {
      pinCode = cleanPin;
    }
  }

  let assetId: string | undefined;
  if (typeof body.assetId === 'string' && body.assetId.trim().length > 0) {
    const cleanAsset = body.assetId.trim().toUpperCase();
    if (cleanAsset.length > 64 || !/^[A-Z0-9_\-]+$/.test(cleanAsset)) {
      fieldErrors.assetId =
        'Asset ID may only contain letters, digits, hyphens, and underscores (max 64 chars).';
    } else {
      assetId = cleanAsset;
    }
  }

  const rawLocSource = body.locationSource as LocationInputMethod | undefined;
  const locationSource: LocationInputMethod =
    rawLocSource && VALID_LOCATION_SOURCES.has(rawLocSource) ? rawLocSource : 'manual';

  const distance = Number(body.distanceObservedMeters);
  if (!Number.isFinite(distance) || distance < 10 || distance > 1000) {
    fieldErrors.distanceObservedMeters =
      'Observation distance must be between 10 and 1000 meters.';
  }

  const coordObj =
    body.coordinates && typeof body.coordinates === 'object'
      ? (body.coordinates as Record<string, unknown>)
      : body;
  const rawLat = Number(coordObj.demoLat ?? coordObj.lat);
  const rawLng = Number(coordObj.demoLng ?? coordObj.lng);
  const rawXPct = coordObj.xPct !== undefined ? Number(coordObj.xPct) : 50;
  const rawYPct = coordObj.yPct !== undefined ? Number(coordObj.yPct) : 50;

  if (!Number.isFinite(rawLat) || rawLat < -90 || rawLat > 90) {
    fieldErrors.lat = 'Latitude must be a valid number between -90 and 90.';
  }
  if (!Number.isFinite(rawLng) || rawLng < -180 || rawLng > 180) {
    fieldErrors.lng = 'Longitude must be a valid number between -180 and 180.';
  }

  let beforePhoto: EvidencePhoto | undefined;
  if (body.beforePhoto !== undefined && body.beforePhoto !== null) {
    if (typeof body.beforePhoto !== 'object' || Array.isArray(body.beforePhoto)) {
      fieldErrors.beforePhoto = 'Invalid photo evidence payload.';
    } else {
      const p = body.beforePhoto as Record<string, unknown>;
      const dataUrl = typeof p.dataUrl === 'string' ? p.dataUrl.trim() : '';
      const source = p.source as EvidencePhoto['source'];

      if (dataUrl.length > MAX_PHOTO_DATAURL_LEN) {
        return {
          valid: false,
          status: 413,
          error: 'Compressed photo exceeds 260KB limit. Please capture a lighter image.',
          fieldErrors: { beforePhoto: 'Photo exceeds 260KB limit.' },
        };
      }
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(dataUrl)) {
        fieldErrors.beforePhoto =
          'Photo must be a base64 JPEG, PNG, or WebP data URL.';
      } else if (!VALID_PHOTO_SOURCES.has(source)) {
        fieldErrors.beforePhoto = 'Invalid photo source flag.';
      } else {
        beforePhoto = {
          dataUrl,
          capturedAt:
            typeof p.capturedAt === 'string' && p.capturedAt.trim()
              ? p.capturedAt.trim().slice(0, 40)
              : new Date().toISOString(),
          source,
          ...(typeof p.caption === 'string' && p.caption.trim()
            ? { caption: stripUnsafeText(p.caption, 200) }
            : {}),
        };
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMsg = Object.values(fieldErrors)[0];
    return {
      valid: false,
      status: 400,
      error: firstMsg,
      fieldErrors,
    };
  }

  const clampedXPct = Number.isFinite(rawXPct)
    ? Math.max(0, Math.min(100, Number(rawXPct.toFixed(2))))
    : 50;
  const clampedYPct = Number.isFinite(rawYPct)
    ? Math.max(0, Math.min(100, Number(rawYPct.toFixed(2))))
    : 50;

  const isBhilai = rawCity.toLowerCase() === 'bhilai';
  const zoneMeta = BHILAI_ZONES.find((z) => z.name === rawZone);
  const resolvedLat =
    isBhilai && zoneMeta
      ? Number((zoneMeta.demoLat + (clampedYPct - 50) * 0.0002).toFixed(4))
      : Number(rawLat.toFixed(4));
  const resolvedLng =
    isBhilai && zoneMeta
      ? Number((zoneMeta.demoLng + (clampedXPct - 50) * 0.0002).toFixed(4))
      : Number(rawLng.toFixed(4));

  let aiTriageSummary: AiTriageSummary | undefined;
  if (body.aiTriageSummary && typeof body.aiTriageSummary === 'object') {
    const ai = body.aiTriageSummary as Record<string, unknown>;
    if (
      VALID_CATEGORIES.has(ai.suggestedCategory as HazardCategory) &&
      VALID_SEVERITIES.has(ai.suggestedSeverity as HazardSeverity) &&
      typeof ai.isElectricalHazard === 'boolean' &&
      typeof ai.isBlurryOrUnclear === 'boolean' &&
      typeof ai.safetyAdviceEn === 'string'
    ) {
      aiTriageSummary = {
        suggestedCategory: ai.suggestedCategory as HazardCategory,
        suggestedSeverity: ai.suggestedSeverity as HazardSeverity,
        isElectricalHazard: ai.isElectricalHazard,
        isBlurryOrUnclear: ai.isBlurryOrUnclear,
        confidence:
          ai.confidence === 'high' || ai.confidence === 'medium' || ai.confidence === 'low'
            ? ai.confidence
            : 'medium',
        safetyAdviceEn: stripUnsafeText(ai.safetyAdviceEn, 500),
        ...(typeof ai.safetyAdviceHi === 'string'
          ? { safetyAdviceHi: stripUnsafeText(ai.safetyAdviceHi, 500) }
          : {}),
        ...(typeof ai.qualityWarning === 'string'
          ? { qualityWarning: stripUnsafeText(ai.qualityWarning, 200) }
          : {}),
        ...(typeof ai.analyzedAt === 'string'
          ? { analyzedAt: ai.analyzedAt.slice(0, 40) }
          : {}),
      };
    }
  }

  return {
    valid: true,
    sanitized: {
      category,
      severity,
      state: rawState,
      city: rawCity,
      pinCode,
      zone: rawZone,
      landmark: rawLandmark,
      assetId,
      locationSource,
      coordinates: {
        xPct: clampedXPct,
        yPct: clampedYPct,
        demoLat: resolvedLat,
        demoLng: resolvedLng,
      },
      description: rawDescription,
      distanceObservedMeters: Math.round(distance),
      beforePhoto,
      aiTriageSummary,
    },
  };
}

export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 12, windowMs = 15 * 60 * 1000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, nowMs = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const cutoff = nowMs - this.windowMs;
    const prev = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (prev.length >= this.maxRequests) {
      const oldest = prev[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.hits.set(key, prev);
      return { allowed: false, retryAfterSeconds };
    }
    prev.push(nowMs);
    this.hits.set(key, prev);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset() {
    this.hits.clear();
  }
}

export interface ServerReportPersistenceAdapter {
  /** True when server-side Firestore Admin SDK / bridge is explicitly configured */
  isFirestoreConfigured: () => boolean;
  /** Attempts to persist the validated report & alert notification to Firestore when configured */
  persistReport?: (
    report: HazardReport,
    notification: LocalAreaNotification
  ) => Promise<{ persistedToFirestore: boolean }>;
}

export interface PublicReportRouterOptions {
  rateLimiter?: SlidingWindowRateLimiter;
  duplicateRadiusMeters?: number;
  persistence?: ServerReportPersistenceAdapter;
  requireAppCheck?: boolean;
  verifyAppCheckToken?: (token: string) => Promise<boolean>;
  initialReports?: HazardReport[];
  onAcceptedReport?: (report: HazardReport) => void;
}

export function getClientRateLimitKey(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown-client';
}

export function createPublicReportRouter(options: PublicReportRouterOptions = {}): {
  router: Router;
  getStoredReports: () => HazardReport[];
} {
  const router = express.Router();
  const rateLimiter = options.rateLimiter ?? new SlidingWindowRateLimiter(12, 15 * 60 * 1000);
  const duplicateRadiusMeters = options.duplicateRadiusMeters ?? 350;
  const persistence: ServerReportPersistenceAdapter = options.persistence ?? {
    isFirestoreConfigured: () => false,
  };

  const publicReportsStore: HazardReport[] = [...(options.initialReports ?? [])];
  const issuedTrackingCodes = new Set<string>(
    publicReportsStore.map((r) => r.trackingCode.toUpperCase())
  );
  let monotonicSeq = 300;

  const generateUniqueIdentifiers = (city: string) => {
    monotonicSeq += 1;
    const seqNum = monotonicSeq;
    const now = Date.now();
    const idEntropy = crypto.randomBytes(4).toString('hex');
    const id = `rep-${now}-${seqNum.toString(36)}-${idEntropy}`;

    const prefix = city.trim().toLowerCase() === 'bhilai' ? 'CS-BHL' : 'CS-IND';
    let trackingCode = '';
    do {
      const codeEntropy = crypto.randomBytes(2).toString('hex').toUpperCase();
      trackingCode = `${prefix}-2026-${String(seqNum).padStart(4, '0')}-${codeEntropy}`;
    } while (issuedTrackingCodes.has(trackingCode));
    issuedTrackingCodes.add(trackingCode);

    return { id, trackingCode };
  };

  router.get('/api/reports/public', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      count: publicReportsStore.length,
      firestoreConfigured: persistence.isFirestoreConfigured(),
      reports: publicReportsStore,
    });
  });

  router.post('/api/reports/public', async (req: Request, res: Response) => {
    const clientKey = getClientRateLimitKey(req);
    const rate = rateLimiter.check(clientKey);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        ok: false,
        reason: 'rate_limited',
        error: 'Too many hazard submissions from your network. Please wait before submitting again.',
        retryAfterSeconds: rate.retryAfterSeconds,
      });
      return;
    }

    const appCheckToken = String(req.headers['x-firebase-appcheck'] ?? '').trim();
    const requireAppCheck =
      options.requireAppCheck ?? process.env.REQUIRE_FIREBASE_APP_CHECK === 'true';

    if (requireAppCheck) {
      if (!appCheckToken || appCheckToken.length < 16) {
        res.status(401).json({
          ok: false,
          reason: 'app_check_required',
          error: 'Valid Firebase App Check verification token is required.',
        });
        return;
      }
      if (options.verifyAppCheckToken) {
        const ok = await options.verifyAppCheckToken(appCheckToken);
        if (!ok) {
          res.status(401).json({
            ok: false,
            reason: 'app_check_invalid',
            error: 'Firebase App Check verification failed.',
          });
          return;
        }
      }
    }

    const validation = validateAndSanitizePublicReport(req.body);
    if (!validation.valid) {
      res.status(validation.status).json({
        ok: false,
        reason: 'validation',
        error: validation.error,
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    const clean = validation.sanitized;

    const duplicate = findDuplicateHazardReport(
      publicReportsStore,
      {
        category: clean.category,
        city: clean.city,
        zone: clean.zone,
        pinCode: clean.pinCode,
        landmark: clean.landmark,
        assetId: clean.assetId,
        lat: clean.coordinates.demoLat,
        lng: clean.coordinates.demoLng,
        xPct: clean.coordinates.xPct,
        yPct: clean.coordinates.yPct,
      },
      duplicateRadiusMeters
    );

    if (duplicate) {
      res.status(409).json({
        ok: false,
        reason: 'duplicate',
        error: `Duplicate prevented: ${duplicate.reason} Existing Tracking ID: ${duplicate.report.trackingCode}.`,
        duplicate,
      });
      return;
    }

    const { id, trackingCode } = generateUniqueIdentifiers(clean.city);
    const nowIso = new Date().toISOString();
    const safeDist = HAZARD_CATEGORIES[clean.category].safeDistanceMeters;
    const suggestedTeam = suggestUnitForZone(clean.zone);
    const slaDueAt = computeSlaDueAt(nowIso, clean.severity);

    const notificationId = `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

    const report: HazardReport = {
      id,
      trackingCode,
      reporterUid: 'public-citizen',
      category: clean.category,
      severity: clean.severity,
      status: 'submitted',
      state: clean.state,
      city: clean.city,
      ...(clean.pinCode ? { pinCode: clean.pinCode } : {}),
      zone: clean.zone,
      landmark: clean.landmark,
      ...(clean.assetId ? { assetId: clean.assetId } : {}),
      locationSource: clean.locationSource,
      coordinates: clean.coordinates,
      description: clean.description,
      distanceObservedMeters: clean.distanceObservedMeters,
      ...(clean.beforePhoto ? { beforePhoto: clean.beforePhoto } : {}),
      ...(clean.aiTriageSummary ? { aiTriageSummary: clean.aiTriageSummary } : {}),
      slaDueAt,
      assignedTeamId: suggestedTeam,
      reportedAt: nowIso,
      updatedAt: nowIso,
      timeline: [
        {
          id: `ev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          timestamp: nowIso,
          actorRole: 'Citizen',
          actorLabel: 'Anonymous Citizen Report',
          action: 'Report Validated & Logged by Server Intake',
          note: `Observed from ${clean.distanceObservedMeters}m distance.${
            clean.assetId ? ` Asset QR: ${clean.assetId}.` : ''
          }${clean.beforePhoto ? ' Hazard photo attached.' : ''} Suggested zone unit: ${suggestedTeam}.`,
        },
      ],
      citizenPiiProtected: true,
      isDemoData: false,
    };

    const notification: LocalAreaNotification = {
      id: notificationId,
      reportId: report.id,
      trackingCode: report.trackingCode,
      kind: 'hazard_reported',
      title: `New Hazard Alert in ${report.zone}, ${report.city}`,
      message: `${HAZARD_CATEGORIES[report.category].label}: ${report.description} Stay at least ${safeDist}m away from ${report.landmark}.`,
      category: report.category,
      categoryVerifiedBySolver: false,
      severity: report.severity,
      status: report.status,
      state: report.state,
      city: report.city,
      zone: report.zone,
      landmark: report.landmark,
      safeDistanceMeters: safeDist,
      ...(report.beforePhoto ? { hazardPhoto: report.beforePhoto } : {}),
      createdAt: nowIso,
      isRead: false,
    };

    let persistedToFirestore = false;
    if (persistence.isFirestoreConfigured() && persistence.persistReport) {
      try {
        const result = await persistence.persistReport(report, notification);
        persistedToFirestore = result.persistedToFirestore;
      } catch (err) {
        console.error('Public report Firestore persistence error:', err);
        res.status(503).json({
          ok: false,
          reason: 'persistence_failed',
          error:
            'Cloud database persistence failed. Your report can be retried safely without re-entering details.',
        });
        return;
      }
    }

    report.syncStatus = persistedToFirestore ? 'synced' : 'pending';
    report.syncTarget = persistedToFirestore ? 'firestore' : 'server_intake';
    report.lastSyncAttemptAt = nowIso;

    publicReportsStore.unshift(report);
    if (publicReportsStore.length > 250) {
      publicReportsStore.pop();
    }
    options.onAcceptedReport?.(report);

    res.status(201).json({
      ok: true,
      report,
      notification,
      persistedToFirestore,
      storageMode: persistedToFirestore ? 'firestore' : 'server_intake_only',
      message: persistedToFirestore
        ? 'Report validated and persisted to Firestore.'
        : 'Report validated and saved on server public intake; Firestore persistence requires Firebase Admin SDK IAM or Anonymous Auth.',
    });
  });

  return {
    router,
    getStoredReports: () => publicReportsStore,
  };
}
