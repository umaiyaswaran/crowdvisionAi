import { AlertOctagon, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { DensityLevel } from '../types';

interface DensityIndicatorProps {
  level: DensityLevel;
  showLabel?: boolean;
}

const CONFIG: Record<
  DensityLevel,
  { label: string; description: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  low: {
    label: 'Low Density',
    description: 'Normal crowd conditions',
    colorClass: 'text-[#22C55E]',
    Icon: CheckCircle2,
  },
  medium: {
    label: 'Medium Density',
    description: 'Increased crowd concentration',
    colorClass: 'text-[#F59E0B]',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High Density',
    description: 'Potential overcrowding',
    colorClass: 'text-[#EF4444]',
    Icon: ShieldAlert,
  },
  critical: {
    label: 'Critical Density',
    description: 'Immediate safety attention required',
    colorClass: 'text-rose-400',
    Icon: AlertOctagon,
  },
};

export function DensityIndicator({ level, showLabel = true }: DensityIndicatorProps) {
  const cfg = CONFIG[level] || CONFIG.low;
  const Icon = cfg.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {showLabel && <span>{cfg.label}</span>}
    </span>
  );
}

export function getDensityDescription(level: DensityLevel): string {
  return (CONFIG[level] || CONFIG.low).description;
}
