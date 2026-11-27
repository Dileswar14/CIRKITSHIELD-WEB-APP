import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  ShieldCheck,
  TriangleAlert,
  UtilityPole,
  Zap,
} from 'lucide-react';
import {
  HazardCategory,
  HazardSeverity,
  ReportStatus,
} from '../types/hazard';

export function CategoryIcon({
  category,
  className = 'w-4 h-4',
}: {
  category: HazardCategory;
  className?: string;
}) {
  switch (category) {
    case 'broken_wire':
      return <Zap className={className} aria-hidden="true" />;
    case 'transformer_fault':
      return <Flame className={className} aria-hidden="true" />;
    case 'waterlogging_electrical':
      return <Droplets className={className} aria-hidden="true" />;
    case 'exposed_sparking_cable':
      return <TriangleAlert className={className} aria-hidden="true" />;
    case 'damaged_pole':
      return <UtilityPole className={className} aria-hidden="true" />;
  }
}

export function SeverityLabel({ severity }: { severity: HazardSeverity }) {
  const config: Record<
    HazardSeverity,
    { label: string; colorClass: string }
  > = {
    critical: {
      label: 'Critical Priority',
      colorClass: 'text-[#FF6500] dark:text-[#FF8533]',
    },
    high: {
      label: 'High Priority',
      colorClass: 'text-[#FF9C00] dark:text-[#FFB340]',
    },
    medium: {
      label: 'Medium Priority',
      colorClass: 'text-[#0064FE] dark:text-[#60A5FA]',
    },
    low: {
      label: 'Low Priority',
      colorClass: 'text-slate-600 dark:text-slate-400',
    },
  };

  const item = config[severity];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${item.colorClass}`}>
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{item.label}</span>
    </span>
  );
}

export function ReportStatusLabel({ status }: { status: ReportStatus }) {
  switch (status) {
    case 'submitted':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#011C4A] dark:text-slate-100">
          <Clock className="w-3.5 h-3.5 text-[#FF9C00] shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Submitted (Awaiting Triage)</span>
        </span>
      );
    case 'triaged':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA]">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Triaged</span>
        </span>
      );
    case 'dispatched':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Field Team Dispatched</span>
        </span>
      );
    case 'field_cleared_pending_verification':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF6500] dark:text-[#FF8533]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Verification Pending</span>
        </span>
      );
    case 'resolved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Verified &amp; Resolved</span>
        </span>
      );
  }
}

export function formatIstTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
