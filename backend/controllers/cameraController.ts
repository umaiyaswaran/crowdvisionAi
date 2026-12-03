import type { Request, Response } from 'express';
import {
  createCameraRecord,
  deleteCameraRecord,
  deleteZone,
  listCameras,
  listZones,
  updateCameraRecord,
  upsertZone,
} from '../services/dataStore.ts';
import { emitToAuthorized } from '../services/socketService.ts';
import { isAllowedStreamScheme, safeNumber, safeString } from '../utils/sanitize.ts';

export async function getCameras(_req: Request, res: Response): Promise<void> {
  const cameras = await listCameras();
  res.json({ success: true, data: cameras });
}

export async function createCamera(req: Request, res: Response): Promise<void> {
  const cameraName = safeString(req.body?.cameraName, 120);
  const location = safeString(req.body?.location, 180);
  const cameraTypeRaw = safeString(req.body?.cameraType, 30);
  const cameraType =
    cameraTypeRaw === 'rtsp' || cameraTypeRaw === 'uploaded_video'
      ? cameraTypeRaw
      : 'webcam';

  const rawStreamUrl = safeString(req.body?.streamUrl, 400);
  if (cameraType === 'rtsp' && rawStreamUrl && !isAllowedStreamScheme(rawStreamUrl)) {
    res.status(400).json({
      success: false,
      message: 'Stream URL must use rtsp://, rtsps://, http://, or https://.',
    });
    return;
  }

  if (!cameraName || !location) {
    res.status(400).json({
      success: false,
      message: 'Camera name and location are required.',
    });
    return;
  }

  const statusRaw = safeString(req.body?.status, 20);
  const status =
    statusRaw === 'offline' || statusRaw === 'processing' || statusRaw === 'error'
      ? statusRaw
      : 'online';

  const created = await createCameraRecord({
    cameraName,
    location,
    cameraType,
    streamConfiguration: {
      streamUrl: rawStreamUrl,
      hasCredentials: rawStreamUrl.includes('@'),
    },
    status,
    detectionEnabled: req.body?.detectionEnabled !== false,
  });

  emitToAuthorized('camera:status', created);
  res.status(201).json({ success: true, data: created });
}

export async function updateCamera(req: Request, res: Response): Promise<void> {
  const id = safeString(req.params.id, 80);
  if (!id) {
    res.status(400).json({ success: false, message: 'Camera ID is required' });
    return;
  }

  const patch: Record<string, unknown> = {};
  if (typeof req.body?.cameraName === 'string') {
    const name = safeString(req.body.cameraName, 120);
    if (!name) {
      res.status(400).json({ success: false, message: 'Camera name cannot be empty' });
      return;
    }
    patch.cameraName = name;
  }
  if (typeof req.body?.location === 'string') {
    patch.location = safeString(req.body.location, 180);
  }
  if (typeof req.body?.cameraType === 'string') {
    const t = safeString(req.body.cameraType, 30);
    if (['webcam', 'uploaded_video', 'rtsp'].includes(t)) patch.cameraType = t;
  }
  if (typeof req.body?.status === 'string') {
    const s = safeString(req.body.status, 20);
    if (['online', 'offline', 'processing', 'error'].includes(s)) patch.status = s;
  }
  if (typeof req.body?.detectionEnabled === 'boolean') {
    patch.detectionEnabled = req.body.detectionEnabled;
  }
  if (typeof req.body?.streamUrl === 'string') {
    const url = safeString(req.body.streamUrl, 400);
    if (url && !isAllowedStreamScheme(url)) {
      res.status(400).json({ success: false, message: 'Invalid stream URL scheme' });
      return;
    }
    patch.streamConfiguration = {
      streamUrl: url,
      hasCredentials: url.includes('@'),
    };
  }

  const updated = await updateCameraRecord(id, patch);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Camera not found' });
    return;
  }

  emitToAuthorized('camera:status', updated);
  res.json({ success: true, data: updated });
}

export async function deleteCamera(req: Request, res: Response): Promise<void> {
  const id = safeString(req.params.id, 80);
  const ok = await deleteCameraRecord(id);
  if (!ok) {
    res.status(404).json({ success: false, message: 'Camera not found' });
    return;
  }
  emitToAuthorized('camera:status', { id, deleted: true });
  res.json({ success: true, message: 'Camera removed' });
}

export async function getZones(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.query.cameraId, 80) || undefined;
  const zones = await listZones(cameraId);
  res.json({ success: true, data: zones });
}

export async function saveZone(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.body?.cameraId, 80);
  const zoneName = safeString(req.body?.zoneName, 120);
  const areaSquareMeters = safeNumber(req.body?.areaSquareMeters, 50, 1, 100000);
  const crowdThreshold = safeNumber(req.body?.crowdThreshold, 20, 1, 10000);
  const calibrated = Boolean(req.body?.calibrated);

  if (!cameraId || !zoneName) {
    res.status(400).json({
      success: false,
      message: 'cameraId and zoneName are required',
    });
    return;
  }

  const saved = await upsertZone({
    id: safeString(req.body?.id, 80) || undefined,
    cameraId,
    zoneName,
    areaSquareMeters,
    polygonCoordinates: Array.isArray(req.body?.polygonCoordinates)
      ? req.body.polygonCoordinates
      : [
          [0.1, 0.15],
          [0.9, 0.15],
          [0.9, 0.9],
          [0.1, 0.9],
        ],
    crowdThreshold,
    calibrated,
  });

  res.status(201).json({ success: true, data: saved });
}

export async function removeZone(req: Request, res: Response): Promise<void> {
  const id = safeString(req.params.id, 80);
  const ok = await deleteZone(id);
  if (!ok) {
    res.status(404).json({ success: false, message: 'Monitoring zone not found' });
    return;
  }
  res.json({ success: true, message: 'Monitoring zone deleted' });
}
