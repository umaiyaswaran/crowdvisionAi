import fs from 'node:fs';
import type { Request, Response } from 'express';
import { resolveSafeUploadPath } from '../middleware/upload.ts';
import {
  forwardVideoToPythonYolo,
  runPersonDetection,
} from '../services/aiService.ts';
import { evaluateCrowdAlert } from '../services/alertManager.ts';
import {
  getCameraById,
  getSettings,
  listDetectionHistory,
  recordDetectionSummary,
  updateCameraRecord,
} from '../services/dataStore.ts';
import { recordHeatmapDetections } from '../services/heatmapService.ts';
import { emitToAuthorized } from '../services/socketService.ts';
import { classifyCrowdDensity } from '../utils/density.ts';
import { safeNumber, safeString } from '../utils/sanitize.ts';

async function requireCamera(cameraId: string, res: Response): Promise<boolean> {
  if (!cameraId) {
    res.status(400).json({ success: false, message: 'cameraId is required' });
    return false;
  }
  if (!(await getCameraById(cameraId))) {
    res.status(404).json({ success: false, message: 'Camera not found' });
    return false;
  }
  return true;
}

async function handleDetectionPostProcess(params: {
  cameraId: string;
  peopleCount: number;
  averageConfidence: number;
  fps: number;
  engine: string;
  sourceType: string;
  detections: Array<{ normalizedBbox: [number, number, number, number]; confidence: number }>;
  frameDataUrl?: string | null;
  width: number;
  height: number;
}) {
  const [settings, camera] = await Promise.all([
    getSettings(),
    getCameraById(params.cameraId),
  ]);

  const cameraName = camera?.cameraName || params.cameraId || 'Live Camera';
  const densityLevel = classifyCrowdDensity(
    params.peopleCount,
    settings.densityThresholds
  );

  recordHeatmapDetections(
    params.cameraId,
    params.detections,
    params.frameDataUrl,
    params.width,
    params.height
  );

  const saved = await recordDetectionSummary({
    cameraId: params.cameraId,
    cameraName,
    peopleCount: params.peopleCount,
    averageConfidence: params.averageConfidence,
    densityLevel,
    fps: params.fps,
    engine: params.engine,
    sourceType: params.sourceType,
    isDemoData: false,
  });

  emitToAuthorized('detection:update', {
    ...saved,
    detections: params.detections,
  });
  emitToAuthorized('crowd:count', {
    cameraId: params.cameraId,
    cameraName,
    peopleCount: params.peopleCount,
    timestamp: saved.timestamp,
  });
  emitToAuthorized('crowd:density', {
    cameraId: params.cameraId,
    cameraName,
    densityLevel,
    peopleCount: params.peopleCount,
    timestamp: saved.timestamp,
  });

  await evaluateCrowdAlert({
    cameraId: params.cameraId,
    cameraName,
    peopleCount: params.peopleCount,
    densityLevel,
    cooldownSeconds: settings.notificationSettings.cooldownSeconds,
  });

  return { densityLevel, saved };
}

export async function detectImage(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ success: false, message: 'No image file uploaded' });
    return;
  }

  const cameraId = safeString(req.body?.cameraId, 80);
  if (!(await requireCamera(cameraId, res))) return;
  const settings = await getSettings();
  const confidenceThreshold = safeNumber(
    req.body?.confidence,
    settings.confidenceThreshold,
    0.1,
    0.95
  );
  try {
    const result = await runPersonDetection({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
      cameraId,
      confidenceThreshold,
    });

    const dataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const { densityLevel } = await handleDetectionPostProcess({
      cameraId,
      peopleCount: result.peopleCount,
      averageConfidence: result.averageConfidence,
      fps: result.fps,
      engine: result.engine,
      sourceType: 'image',
      detections: result.detections,
      frameDataUrl: result.annotatedImageBase64
        ? `data:image/jpeg;base64,${result.annotatedImageBase64}`
        : dataUrl,
      width: result.width,
      height: result.height,
    });

    res.json({
      success: true,
      data: {
        ...result,
        cameraId,
        densityLevel,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      message: err instanceof Error ? err.message : 'AI detection failed',
    });
  }
}

export async function detectBase64Frame(req: Request, res: Response): Promise<void> {
  const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
  const cameraId = safeString(req.body?.cameraId, 80);
  if (!(await requireCamera(cameraId, res))) return;
  const sourceType = safeString(req.body?.sourceType, 40) || 'webcam';

  if (!imageBase64) {
    res.status(400).json({ success: false, message: 'imageBase64 frame payload required' });
    return;
  }

  const settings = await getSettings();
  const confidenceThreshold = safeNumber(
    req.body?.confidence,
    settings.confidenceThreshold,
    0.1,
    0.95
  );

  const cleanB64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(cleanB64, 'base64');

  if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
    res.status(400).json({ success: false, message: 'Invalid image frame buffer size' });
    return;
  }

  try {
    const result = await runPersonDetection({
      buffer,
      filename: 'frame.jpg',
      mimeType: 'image/jpeg',
      cameraId,
      confidenceThreshold,
    });

    const frameDataUrl = imageBase64.startsWith('data:image/')
      ? imageBase64
      : `data:image/jpeg;base64,${cleanB64}`;

    const { densityLevel } = await handleDetectionPostProcess({
      cameraId,
      peopleCount: result.peopleCount,
      averageConfidence: result.averageConfidence,
      fps: result.fps,
      engine: result.engine,
      sourceType,
      detections: result.detections,
      frameDataUrl: result.annotatedImageBase64
        ? `data:image/jpeg;base64,${result.annotatedImageBase64}`
        : frameDataUrl,
      width: result.width,
      height: result.height,
    });

    res.json({
      success: true,
      data: {
        ...result,
        cameraId,
        densityLevel,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      message: err instanceof Error ? err.message : 'Frame detection unavailable',
    });
  }
}

export async function detectVideo(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ success: false, message: 'No video file uploaded' });
    return;
  }

  const cameraId = safeString(req.body?.cameraId, 80);
  if (!(await requireCamera(cameraId, res))) return;
  const settings = await getSettings();
  const confidenceThreshold = safeNumber(
    req.body?.confidence,
    settings.confidenceThreshold,
    0.1,
    0.95
  );
  const frameStride = safeNumber(req.body?.frameStride, 5, 1, 30);

  let safePath = '';
  try {
    safePath = resolveSafeUploadPath(req.file.filename);
    const fileBuffer = fs.readFileSync(safePath);

    const pythonResult = await forwardVideoToPythonYolo({
      fileBuffer,
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
      cameraId,
      confidenceThreshold,
      frameStride,
    });

    const summary = (pythonResult.summary || {}) as {
      latestPeopleCount?: number;
      averageConfidence?: number;
    };
    const latestCount = Number(summary.latestPeopleCount || 0);
    const avgConf = Number(summary.averageConfidence || 0);
    const procFps = Number(pythonResult.processingFps || 0);

    const { densityLevel } = await handleDetectionPostProcess({
      cameraId,
      peopleCount: latestCount,
      averageConfidence: avgConf,
      fps: procFps,
      engine: 'yolov8-python',
      sourceType: 'video',
      detections: [],
      frameDataUrl: pythonResult.latestAnnotatedFrameBase64
        ? `data:image/jpeg;base64,${pythonResult.latestAnnotatedFrameBase64}`
        : null,
      width: 640,
      height: 360,
    });

    res.json({
      success: true,
      data: {
        ...pythonResult,
        densityLevel,
      },
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      code: 'PYTHON_AI_OFFLINE',
      message:
        err instanceof Error
          ? err.message
          : 'Python YOLOv8 video processing service unavailable',
    });
  } finally {
    if (safePath && fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
  }
}

export async function startDetectionSession(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.body?.cameraId, 80);
  if (!cameraId) {
    res.status(400).json({ success: false, message: 'cameraId is required' });
    return;
  }

  const updated = await updateCameraRecord(cameraId, {
    status: 'processing',
    lastConnectedAt: new Date().toISOString(),
  });
  if (!updated) {
    res.status(404).json({ success: false, message: 'Camera not found' });
    return;
  }
  emitToAuthorized('camera:status', updated);
  res.json({
    success: true,
    data: { cameraId, status: 'processing', startedAt: new Date().toISOString() },
  });
}

export async function stopDetectionSession(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.body?.cameraId, 80);
  if (!cameraId) {
    res.status(400).json({ success: false, message: 'cameraId is required' });
    return;
  }

  const updated = await updateCameraRecord(cameraId, {
    status: 'online',
  });
  if (!updated) {
    res.status(404).json({ success: false, message: 'Camera not found' });
    return;
  }
  emitToAuthorized('camera:status', updated);
  res.json({
    success: true,
    data: { cameraId, status: 'online', stoppedAt: new Date().toISOString() },
  });
}

export async function getDetectionHistory(req: Request, res: Response): Promise<void> {
  const cameraId = safeString(req.query.cameraId, 80) || undefined;
  const page = safeNumber(req.query.page, 1, 1, 1000);
  const limit = safeNumber(req.query.limit, 20, 1, 100);

  const history = await listDetectionHistory({ cameraId, page, limit });
  res.json({ success: true, data: history });
}
