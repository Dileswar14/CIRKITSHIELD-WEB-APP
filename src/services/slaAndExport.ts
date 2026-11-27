import { DEMO_FIELD_TEAMS, HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { HazardReport, HazardSeverity, PoleAsset } from '../types/hazard';

export const SLA_HOURS_BY_SEVERITY: Record<HazardSeverity, number> = {
  critical: 2,
  high: 6,
  medium: 24,
  low: 48,
};

export function computeSlaDueAt(reportedAtIso: string, severity: HazardSeverity): string {
  const baseMs = Date.parse(reportedAtIso) || Date.now();
  const hours = SLA_HOURS_BY_SEVERITY[severity] ?? 24;
  return new Date(baseMs + hours * 3600 * 1000).toISOString();
}

export interface SlaStatusInfo {
  dueAtIso: string;
  remainingMs: number;
  isOverdue: boolean;
  label: string;
}

export function getSlaStatus(report: HazardReport, nowMs = Date.now()): SlaStatusInfo {
  const dueAtIso = report.slaDueAt || computeSlaDueAt(report.reportedAt, report.severity);
  if (report.status === 'resolved') {
    return {
      dueAtIso,
      remainingMs: 0,
      isOverdue: false,
      label: 'SLA Closed Safe',
    };
  }
  const dueMs = Date.parse(dueAtIso) || nowMs;
  const remainingMs = dueMs - nowMs;
  const absMins = Math.round(Math.abs(remainingMs) / 60000);
  const hrs = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const timeText = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

  if (remainingMs < 0) {
    return {
      dueAtIso,
      remainingMs,
      isOverdue: true,
      label: `ESCALATED (${timeText} overdue)`,
    };
  }
  return {
    dueAtIso,
    remainingMs,
    isOverdue: false,
    label: `${timeText} left`,
  };
}

export function suggestUnitForZone(zone: string): string {
  const z = zone.toLowerCase();
  if (z.includes('supela') || z.includes('nehru') || z.includes('smriti')) {
    return 'unit-bravo';
  }
  if (z.includes('risali') || z.includes('sector 9') || z.includes('hudco')) {
    return 'unit-charlie';
  }
  if (z.includes('power house') || z.includes('vaishali') || z.includes('delhi')) {
    return 'unit-delta';
  }
  return DEMO_FIELD_TEAMS[0].id;
}

export function exportReportsToCsv(reports: HazardReport[]): void {
  const headers = [
    'TrackingCode',
    'Category',
    'Severity',
    'Status',
    'State',
    'City',
    'PinCode',
    'Zone',
    'Landmark',
    'AssetID',
    'AssignedUnit',
    'SightingsCount',
    'ETA',
    'ReportedAt',
    'UpdatedAt',
    'FeedbackRating',
  ];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = reports.map((r) => [
    r.trackingCode,
    HAZARD_CATEGORIES[r.category].label,
    r.severity,
    r.status,
    r.state,
    r.city,
    r.pinCode ?? '',
    r.zone,
    r.landmark,
    r.assetId ?? '',
    r.assignedTeamId ?? '',
    1 + (r.duplicateConfirmations ?? 0),
    r.estimatedResolutionTime ?? '',
    r.reportedAt,
    r.updatedAt,
    r.citizenFeedback?.rating ?? '',
  ]);

  const csvContent =
    [headers.map(escapeCsv).join(','), ...rows.map((row) => row.map(escapeCsv).join(','))].join(
      '\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cirkitshield-officer-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildRepeatFaultAssets(reports: HazardReport[]): {
  assetId: string;
  city: string;
  zone: string;
  landmark: string;
  faultCount: number;
  openCount: number;
}[] {
  const map = new Map<
    string,
    {
      assetId: string;
      city: string;
      zone: string;
      landmark: string;
      faultCount: number;
      openCount: number;
    }
  >();

  reports.forEach((r) => {
    const key = r.assetId || `${r.city.slice(0, 3).toUpperCase()}-${r.zone.slice(0, 4).toUpperCase()}`;
    const existing = map.get(key);
    const weight = 1 + (r.duplicateConfirmations ?? 0);
    if (existing) {
      existing.faultCount += weight;
      if (r.status !== 'resolved') existing.openCount += 1;
    } else {
      map.set(key, {
        assetId: r.assetId || `ZONE-${key}`,
        city: r.city,
        zone: r.zone,
        landmark: r.landmark,
        faultCount: weight,
        openCount: r.status !== 'resolved' ? 1 : 0,
      });
    }
  });

  return Array.from(map.values())
    .sort((a, b) => b.faultCount - a.faultCount)
    .slice(0, 8);
}

export const SAMPLE_QR_ASSETS: PoleAsset[] = [
  {
    assetId: 'BHL-POLE-SUP-104',
    assetType: 'pole',
    city: 'Bhilai',
    zone: 'Supela (G.E. Road Corridor)',
    landmark: 'Near Akashganga Market pedestrian crossing, Pole #104',
    lat: 21.2091,
    lng: 81.3318,
    faultCount: 3,
  },
  {
    assetId: 'BHL-FDR-CIV-012',
    assetType: 'feeder_pillar',
    city: 'Bhilai',
    zone: 'Civic Centre & Sector 1',
    landmark: 'Behind Indira Place parking feeder pillar #012',
    lat: 21.1941,
    lng: 81.3514,
    faultCount: 2,
  },
  {
    assetId: 'BHL-TX-RIS-007',
    assetType: 'transformer',
    city: 'Bhilai',
    zone: 'Risali (Maitri Nagar)',
    landmark: 'Maitri Nagar school bus stop corner transformer #007',
    lat: 21.1688,
    lng: 81.3685,
    faultCount: 2,
  },
  {
    assetId: 'BHL-STL-PWR-014',
    assetType: 'streetlight',
    city: 'Bhilai',
    zone: 'Power House (Station Road)',
    landmark: 'Opposite Overbridge east approach, streetlight pole #14',
    lat: 21.2143,
    lng: 81.3772,
    faultCount: 1,
  },
];
