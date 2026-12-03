import type { Request, Response } from 'express';
import { fetchPythonHeatmap } from '../services/aiService.ts';
import { listZones } from '../services/dataStore.ts';
import {
  clearCameraHeatmapBuffer,
  getCameraHeatmapBuffer,
} from '../services/heatmapService.ts';
import { safeNumber, safeString } from '../utils/sanitize.ts';

export async function getHeatmap(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.params.cameraId, 80);
  const alpha = safeNumber(req.query.alpha, 0.55, 0.1, 0.95);

  if (!cameraId) {
    res.status(400).json({ success: false, message: 'cameraId is required' });
    return;
  }

  const [pythonHeatmap, localBuffer, zones] = await Promise.all([
    fetchPythonHeatmap(cameraId, alpha),
    Promise.resolve(getCameraHeatmapBuffer(cameraId)),
    listZones(cameraId),
  ]);

  res.json({
    success: true,
    data: {
      cameraId,
      pythonHeatmap,
      spatialBuffer: localBuffer,
      zones,
      hasData: Boolean(pythonHeatmap || (localBuffer && localBuffer.points.length > 0)),
    },
  });
}

export async function resetHeatmap(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.params.cameraId, 80);
  clearCameraHeatmapBuffer(cameraId);
  res.json({ success: true, message: 'Heatmap buffer cleared', cameraId });
}
