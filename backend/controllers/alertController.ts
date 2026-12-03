import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  createAlertRecord,
  deleteAlertRecord,
  getCameraById,
  listAlerts,
  updateAlertStatus,
} from '../services/dataStore.ts';
import { emitToAuthorized } from '../services/socketService.ts';
import { safeNumber, safeString } from '../utils/sanitize.ts';

export async function getAlerts(req: Request, res: Response): Promise<void> {
  const severity = safeString(req.query.severity, 30) || 'all';
  const status = safeString(req.query.status, 30) || 'all';
  const search = safeString(req.query.search, 120) || '';
  const dateFrom = safeString(req.query.dateFrom, 40) || undefined;
  const dateTo = safeString(req.query.dateTo, 40) || undefined;
  const page = safeNumber(req.query.page, 1, 1, 1000);
  const limit = safeNumber(req.query.limit, 25, 1, 100);

  const result = await listAlerts({
    severity,
    status,
    search,
    dateFrom,
    dateTo,
    page,
    limit,
  });

  res.json({ success: true, data: result });
}

export async function createAlert(req: Request, res: Response): Promise<void> {
  const alertType = safeString(req.body?.alertType, 100) || 'Manual alert';
  const sevRaw = safeString(req.body?.severity, 20);
  const severity =
    sevRaw === 'critical' || sevRaw === 'high' || sevRaw === 'system'
      ? sevRaw
      : 'medium';
  const cameraId = safeString(req.body?.cameraId, 80) || 'system';
  const peopleCount = safeNumber(req.body?.peopleCount, 0, 0, 100000);
  const message = safeString(req.body?.message, 500);

  if (!message) {
    res.status(400).json({ success: false, message: 'Alert message is required' });
    return;
  }

  const cam = cameraId !== 'system' ? await getCameraById(cameraId) : null;
  const created = await createAlertRecord({
    alertType,
    severity,
    cameraId,
    cameraName: cam?.cameraName || safeString(req.body?.cameraName, 120) || 'System',
    peopleCount,
    message,
    status: 'active',
    isDemoData: false,
  });

  emitToAuthorized('alert:new', created);
  res.status(201).json({ success: true, data: created });
}

export async function acknowledgeAlert(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const id = safeString(req.params.id, 80);
  const actor = req.user?.name || req.user?.email || 'Operator';
  const updated = await updateAlertStatus(id, 'acknowledged', actor);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Alert not found' });
    return;
  }
  emitToAuthorized('alert:updated', updated);
  res.json({ success: true, data: updated });
}

export async function resolveAlert(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const id = safeString(req.params.id, 80);
  const actor = req.user?.name || req.user?.email || 'Operator';
  const updated = await updateAlertStatus(id, 'resolved', actor);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Alert not found' });
    return;
  }
  emitToAuthorized('alert:updated', updated);
  res.json({ success: true, data: updated });
}

export async function deleteAlert(req: Request, res: Response): Promise<void> {
  const id = safeString(req.params.id, 80);
  const ok = await deleteAlertRecord(id);
  if (!ok) {
    res.status(404).json({ success: false, message: 'Alert not found' });
    return;
  }
  emitToAuthorized('alert:deleted', { id });
  res.json({ success: true, message: 'Alert deleted' });
}
