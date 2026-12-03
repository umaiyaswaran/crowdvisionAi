import type { Request, Response } from 'express';
import {
  getAnalyticsSeries,
  getOverviewSummary,
  listCameras,
} from '../services/dataStore.ts';
import { safeNumber, safeString } from '../utils/sanitize.ts';

export async function getOverviewAnalytics(_req: Request, res: Response): Promise<void> {
  const [overview, cameras] = await Promise.all([
    getOverviewSummary(),
    listCameras(),
  ]);

  res.json({
    success: true,
    data: {
      ...overview,
      cameraPerformance: {
        active: cameras.filter((c) => c.status === 'online' || c.status === 'processing').length,
        inactive: cameras.filter((c) => c.status === 'offline' || c.status === 'error').length,
        total: cameras.length,
        averageFps: overview.processingFps,
      },
    },
  });
}

export async function getHourlyAnalytics(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.query.cameraId, 80) || 'all';
  const days = safeNumber(req.query.days, 2, 1, 90);
  const result = await getAnalyticsSeries({
    granularity: 'hourly',
    cameraId,
    days,
    dateFrom: safeString(req.query.dateFrom, 40) || undefined,
    dateTo: safeString(req.query.dateTo, 40) || undefined,
  });
  res.json({ success: true, data: result });
}

export async function getDailyAnalytics(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.query.cameraId, 80) || 'all';
  const days = safeNumber(req.query.days, 14, 1, 365);
  const result = await getAnalyticsSeries({
    granularity: 'daily',
    cameraId,
    days,
    dateFrom: safeString(req.query.dateFrom, 40) || undefined,
    dateTo: safeString(req.query.dateTo, 40) || undefined,
  });
  res.json({ success: true, data: result });
}

export async function getWeeklyAnalytics(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.query.cameraId, 80) || 'all';
  const days = safeNumber(req.query.days, 60, 7, 365);
  const result = await getAnalyticsSeries({
    granularity: 'weekly',
    cameraId,
    days,
    dateFrom: safeString(req.query.dateFrom, 40) || undefined,
    dateTo: safeString(req.query.dateTo, 40) || undefined,
  });
  res.json({ success: true, data: result });
}

export async function getMonthlyAnalytics(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.query.cameraId, 80) || 'all';
  const days = safeNumber(req.query.days, 180, 30, 730);
  const result = await getAnalyticsSeries({
    granularity: 'monthly',
    cameraId,
    days,
    dateFrom: safeString(req.query.dateFrom, 40) || undefined,
    dateTo: safeString(req.query.dateTo, 40) || undefined,
  });
  res.json({ success: true, data: result });
}
