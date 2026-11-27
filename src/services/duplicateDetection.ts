import {
  DuplicateCheckCandidate,
  DuplicateMatchResult,
  HazardReport,
} from '../types/hazard';

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function normalizeText(value?: string): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'near',
  'road',
  'lane',
  'street',
  'marg',
  'pole',
  'wire',
  'cable',
  'box',
  'area',
  'zone',
  'sector',
  'main',
  'opposite',
  'behind',
  'front',
  'corner',
  'market',
  'chowk',
  'nagar',
  'colony',
]);

function hasSharedLandmarkTokens(a?: string, b?: string): boolean {
  const tokensA = normalizeText(a)
    .split(' ')
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  const tokensB = new Set(
    normalizeText(b)
      .split(' ')
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
  );

  return tokensA.some((token) => tokensB.has(token));
}

function zonesMatch(zoneA: string, zoneB: string): boolean {
  const a = normalizeText(zoneA);
  const b = normalizeText(zoneB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 5 && b.includes(a)) return true;
  if (b.length >= 5 && a.includes(b)) return true;
  return false;
}

/**
 * Checks whether an active (unresolved) report of the same hazard category
 * already exists at the same asset, locality, or configurable proximity radius.
 */
export function findDuplicateHazardReport(
  reports: HazardReport[],
  candidate: DuplicateCheckCandidate,
  radiusThresholdMeters = 350
): DuplicateMatchResult | null {
  const candCity = normalizeText(candidate.city);
  const candPin = (candidate.pinCode ?? '').trim();
  const candAsset = (candidate.assetId ?? '').trim().toUpperCase();

  for (const report of reports) {
    if (report.status === 'resolved') continue;
    if (report.category !== candidate.category) continue;

    const distMeters = Math.round(
      haversineDistanceMeters(
        candidate.lat,
        candidate.lng,
        report.coordinates.demoLat,
        report.coordinates.demoLng
      )
    );

    if (
      candAsset &&
      report.assetId &&
      report.assetId.trim().toUpperCase() === candAsset
    ) {
      return {
        report,
        distanceMeters: distMeters,
        reason: `Pole/Transformer asset ${candAsset} already has an active open report.`,
      };
    }

    const sameCity = Boolean(candCity) && normalizeText(report.city) === candCity;
    const sameZone = sameCity && zonesMatch(candidate.zone, report.zone);
    const samePin =
      Boolean(candPin) && Boolean(report.pinCode) && candPin === report.pinCode?.trim();
    const sharedLandmark = hasSharedLandmarkTokens(
      candidate.landmark,
      report.landmark
    );

    const isBhilai = candCity === 'bhilai' && normalizeText(report.city) === 'bhilai';
    const pinDistancePct =
      candidate.xPct !== undefined && candidate.yPct !== undefined
        ? Math.hypot(
            candidate.xPct - report.coordinates.xPct,
            candidate.yPct - report.coordinates.yPct
          )
        : 999;

    // 1. Configurable geographic cluster radius (default 350m, team adjustable 100m-500m)
    if (distMeters <= radiusThresholdMeters || (isBhilai && pinDistancePct <= 5.5)) {
      return {
        report,
        distanceMeters: distMeters,
        reason: `Same hazard type already reported within ${radiusThresholdMeters}m threshold (~${Math.max(
          10,
          distMeters
        )}m away).`,
      };
    }

    // 2. Same city + same ward/sector/zone
    if (sameZone) {
      return {
        report,
        distanceMeters: distMeters,
        reason: `Same hazard category is already active in ${report.zone}, ${report.city}.`,
      };
    }

    // 3. Same city + same 6-digit PIN + matching landmark keyword
    if (sameCity && samePin && sharedLandmark) {
      return {
        report,
        distanceMeters: distMeters,
        reason: `Same hazard category already reported near PIN ${report.pinCode} (${report.landmark}).`,
      };
    }
  }

  return null;
}

export interface HazardCluster {
  clusterId: string;
  primary: HazardReport;
  members: HazardReport[];
  totalReportsCount: number;
  totalCitizenSightings: number;
}

export function clusterNearbyReports(
  reports: HazardReport[],
  radiusMeters = 350
): HazardCluster[] {
  const clusters: HazardCluster[] = [];

  for (const rep of reports) {
    const match = clusters.find(
      (c) =>
        c.primary.category === rep.category &&
        c.primary.status !== 'resolved' &&
        rep.status !== 'resolved' &&
        haversineDistanceMeters(
          c.primary.coordinates.demoLat,
          c.primary.coordinates.demoLng,
          rep.coordinates.demoLat,
          rep.coordinates.demoLng
        ) <= radiusMeters
    );

    if (match) {
      match.members.push(rep);
      match.totalReportsCount += 1;
      match.totalCitizenSightings += 1 + (rep.duplicateConfirmations ?? 0);
    } else {
      clusters.push({
        clusterId: rep.id,
        primary: rep,
        members: [rep],
        totalReportsCount: 1,
        totalCitizenSightings: 1 + (rep.duplicateConfirmations ?? 0),
      });
    }
  }

  return clusters;
}
