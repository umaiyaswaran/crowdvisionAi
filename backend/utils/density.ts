export type DensityLevel = 'low' | 'medium' | 'high' | 'critical';

export interface DensityThresholds {
  low: number;
  medium: number;
  high: number;
  critical: number;
}

export const DEFAULT_DENSITY_THRESHOLDS: DensityThresholds = {
  low: 5,
  medium: 12,
  high: 22,
  critical: 35,
};

export function classifyCrowdDensity(
  peopleCount: number,
  thresholds: DensityThresholds = DEFAULT_DENSITY_THRESHOLDS
): DensityLevel {
  if (peopleCount >= thresholds.critical) return 'critical';
  if (peopleCount >= thresholds.high) return 'high';
  if (peopleCount >= thresholds.medium) return 'medium';
  return 'low';
}

export function estimatePhysicalDensity(
  peopleCount: number,
  areaSquareMeters?: number,
  calibrated?: boolean
): {
  peoplePerSqMeter: number | null;
  calibrated: boolean;
  note: string;
} {
  if (!areaSquareMeters || areaSquareMeters <= 0) {
    return {
      peoplePerSqMeter: null,
      calibrated: false,
      note: 'Configure monitoring zone area (m²) to estimate spatial density.',
    };
  }
  const value = Number((peopleCount / areaSquareMeters).toFixed(3));
  return {
    peoplePerSqMeter: value,
    calibrated: Boolean(calibrated),
    note: calibrated
      ? 'Estimated from calibrated zone area (persons/m²).'
      : 'Approximate estimate only — camera perspective calibration recommended.',
  };
}
