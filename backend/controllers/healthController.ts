import type { Request, Response } from 'express';
import { connectDatabase, getDatabaseStatus } from '../config/db.ts';
import { getAiHealthStatus } from '../services/aiService.ts';

export async function getSystemHealth(_req: Request, res: Response): Promise<void> {
  const [database, ai] = await Promise.all([
    Promise.resolve(getDatabaseStatus()),
    getAiHealthStatus(),
  ]);

  res.json({
    success: true,
    data: {
      backend: {
        status: 'online',
        uptimeSec: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
      database,
      ai,
    },
  });
}

export async function getDatabaseHealth(_req: Request, res: Response): Promise<void> {
  res.json({
    success: true,
    data: getDatabaseStatus(),
  });
}

export async function retryDatabaseConnection(_req: Request, res: Response): Promise<void> {
  await connectDatabase();
  const status = getDatabaseStatus();
  res.status(status.connected || !status.configured ? 200 : 503).json({
    success: status.connected,
    data: status,
  });
}

export async function getAiHealth(_req: Request, res: Response): Promise<void> {
  const ai = await getAiHealthStatus();
  res.json({
    success: true,
    data: ai,
  });
}
