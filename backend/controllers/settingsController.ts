import type { Request, Response } from 'express';
import { getSettings, updateSettingsRecord } from '../services/dataStore.ts';
import { emitToAuthorized } from '../services/socketService.ts';
import { safeNumber, safeString } from '../utils/sanitize.ts';

export async function fetchSettings(_req: Request, res: Response): Promise<void> {
  const settings = await getSettings();
  res.json({ success: true, data: settings });
}

export async function saveSettings(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  const patch: Record<string, unknown> = {};

  if (typeof body.appName === 'string') {
    patch.appName = safeString(body.appName, 80) || 'CrowdVision AI';
  }
  if (typeof body.themePreference === 'string') {
    patch.themePreference = safeString(body.themePreference, 40) || 'dark-command';
  }
  if (typeof body.aiModel === 'string') {
    const model = safeString(body.aiModel, 40);
    if (['yolov8n', 'yolov8s', 'yolov8m'].includes(model)) patch.aiModel = model;
  }
  if (body.confidenceThreshold !== undefined) {
    patch.confidenceThreshold = safeNumber(body.confidenceThreshold, 0.15, 0.1, 0.95);
  }
  if (body.detectionIntervalMs !== undefined) {
    patch.detectionIntervalMs = safeNumber(body.detectionIntervalMs, 1200, 250, 10000);
  }
  if (typeof body.frameResolution === 'string') {
    const resStr = safeString(body.frameResolution, 20);
    if (['480x360', '640x480', '1280x720'].includes(resStr)) {
      patch.frameResolution = resStr;
    }
  }
  if (typeof body.detectionEnabled === 'boolean') {
    patch.detectionEnabled = body.detectionEnabled;
  }

  if (body.densityThresholds && typeof body.densityThresholds === 'object') {
    const dt = body.densityThresholds;
    const low = safeNumber(dt.low, 5, 1, 500);
    const medium = safeNumber(dt.medium, 12, low + 1, 1000);
    const high = safeNumber(dt.high, 22, medium + 1, 5000);
    const critical = safeNumber(dt.critical, 35, high + 1, 10000);
    patch.densityThresholds = { low, medium, high, critical };
  }

  if (body.notificationSettings && typeof body.notificationSettings === 'object') {
    const ns = body.notificationSettings;
    patch.notificationSettings = {
      realTimeToast: Boolean(ns.realTimeToast),
      soundAlerts: Boolean(ns.soundAlerts),
      cooldownSeconds: safeNumber(ns.cooldownSeconds, 30, 10, 600),
    };
  }

  const updated = await updateSettingsRecord(patch);
  emitToAuthorized('settings:updated', updated);
  res.json({ success: true, data: updated });
}
