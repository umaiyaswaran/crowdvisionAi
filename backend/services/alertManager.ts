import type { DensityLevel } from '../utils/density.ts';
import { createAlertRecord } from './dataStore.ts';
import { emitToAuthorized } from './socketService.ts';

interface CameraAlertState {
  lastDensityLevel: DensityLevel;
  lastAlertTimestampMs: number;
}

const cameraAlertStates = new Map<string, CameraAlertState>();

const SEVERITY_RANK: Record<DensityLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

export async function evaluateCrowdAlert(params: {
  cameraId: string;
  cameraName: string;
  peopleCount: number;
  densityLevel: DensityLevel;
  cooldownSeconds: number;
}): Promise<void> {
  const { cameraId, cameraName, peopleCount, densityLevel, cooldownSeconds } = params;
  const prev = cameraAlertStates.get(cameraId) || {
    lastDensityLevel: 'low',
    lastAlertTimestampMs: 0,
  };

  const now = Date.now();
  const cooldownMs = Math.max(10, cooldownSeconds) * 1000;

  if (densityLevel === 'low') {
    cameraAlertStates.set(cameraId, {
      lastDensityLevel: 'low',
      lastAlertTimestampMs: prev.lastAlertTimestampMs,
    });
    return;
  }

  const crossedHigher =
    SEVERITY_RANK[densityLevel] > SEVERITY_RANK[prev.lastDensityLevel];
  const cooldownElapsed = now - prev.lastAlertTimestampMs >= cooldownMs;

  if (!crossedHigher && !cooldownElapsed) {
    return;
  }

  const alertTypeMap: Record<Exclude<DensityLevel, 'low'>, string> = {
    medium: 'Medium crowd warning',
    high: 'High crowd alert',
    critical: 'Critical overcrowding alert',
  };

  const messageMap: Record<Exclude<DensityLevel, 'low'>, string> = {
    medium: `Increased crowd concentration detected on ${cameraName} (${peopleCount} people).`,
    high: `Potential overcrowding detected on ${cameraName} (${peopleCount} people).`,
    critical: `Immediate safety attention required: critical crowd level on ${cameraName} (${peopleCount} people).`,
  };

  const alert = await createAlertRecord({
    alertType: alertTypeMap[densityLevel],
    severity: densityLevel,
    cameraId,
    cameraName,
    peopleCount,
    message: messageMap[densityLevel],
    status: 'active',
    isDemoData: false,
  });

  cameraAlertStates.set(cameraId, {
    lastDensityLevel: densityLevel,
    lastAlertTimestampMs: now,
  });

  emitToAuthorized('alert:new', alert);
}
