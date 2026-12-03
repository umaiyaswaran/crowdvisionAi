import { env } from '../config/env.ts';
import type { DensityLevel } from '../utils/density.ts';
import { emitToAuthorized } from './socketService.ts';

export interface AiHealthStatus {
  pythonYoloConnected: boolean;
  pythonYoloUrl: string;
  pythonModel: string | null;
  activeEngine: 'yolov8-python' | 'offline';
  message: string;
  checkedAt: string;
}

export interface DetectedPerson {
  label: 'person';
  confidence: number;
  bbox: [number, number, number, number]; // [x1, y1, x2, y2] in pixels when known
  normalizedBbox: [number, number, number, number]; // [ymin, xmin, ymax, xmax] in 0..1
}

export interface DetectionResult {
  peopleCount: number;
  averageConfidence: number;
  fps: number;
  width: number;
  height: number;
  detections: DetectedPerson[];
  annotatedImageBase64?: string | null;
  engine: 'yolov8-python';
  densityLevel?: DensityLevel;
}

export async function getAiHealthStatus(): Promise<AiHealthStatus> {
  const checkedAt = new Date().toISOString();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
    const resp = await fetch(`${env.aiServiceUrl}/health`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.ok) {
      const data = (await resp.json()) as { status?: string; model?: string };
      if (data.status === 'ok') {
        return {
          pythonYoloConnected: true,
          pythonYoloUrl: env.aiServiceUrl,
          pythonModel: data.model || 'yolov8n.pt',
          activeEngine: 'yolov8-python',
          message: `Python YOLOv8 service connected (${data.model || 'yolov8n.pt'})`,
          checkedAt,
        };
      }
    }
  } catch {
    // Python service not running or unreachable
  }

  return {
    pythonYoloConnected: false,
    pythonYoloUrl: env.aiServiceUrl,
    pythonModel: null,
    activeEngine: 'offline',
    message: 'Python YOLOv8 service is offline.',
    checkedAt,
  };
}

async function detectWithPythonYolo(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  cameraId: string,
  confidenceThreshold: number
): Promise<DetectionResult> {
  const form = new FormData();
  const blob = new Blob([new Uint8Array(buffer)], {
    type: mimeType || 'image/jpeg',
  });
  form.append('file', blob, filename || 'frame.jpg');
  form.append('camera_id', cameraId);
  form.append('confidence', String(confidenceThreshold));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  const resp = await fetch(`${env.aiServiceUrl}/detect/image`, {
    method: 'POST',
    body: form,
    signal: controller.signal,
  });
  clearTimeout(timer);

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Python AI service error (${resp.status}): ${errText}`);
  }

  const data = (await resp.json()) as {
    peopleCount: number;
    averageConfidence: number;
    fps: number;
    width: number;
    height: number;
    detections: DetectedPerson[];
    annotatedImageBase64?: string | null;
  };

  return {
    peopleCount: data.peopleCount ?? 0,
    averageConfidence: data.averageConfidence ?? 0,
    fps: data.fps ?? 0,
    width: data.width ?? 640,
    height: data.height ?? 360,
    detections: data.detections || [],
    annotatedImageBase64: data.annotatedImageBase64 || null,
    engine: 'yolov8-python',
  };
}

export async function runPersonDetection(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  cameraId: string;
  confidenceThreshold: number;
}): Promise<DetectionResult> {
  const health = await getAiHealthStatus();

  if (health.pythonYoloConnected) {
    return detectWithPythonYolo(
      params.buffer,
      params.filename,
      params.mimeType,
      params.cameraId,
      params.confidenceThreshold
    );
  }

  emitToAuthorized('system:status', { ai: health });
  throw new Error(
    `Python YOLOv8 AI service is offline at ${env.aiServiceUrl}. Start ai-service/main.py to run detection.`
  );
}

export async function forwardVideoToPythonYolo(params: {
  fileBuffer: Buffer;
  filename: string;
  mimeType: string;
  cameraId: string;
  confidenceThreshold: number;
  frameStride?: number;
}): Promise<Record<string, unknown>> {
  const health = await getAiHealthStatus();
  if (!health.pythonYoloConnected) {
    throw new Error(
      `Python YOLOv8 AI service is disconnected (${env.aiServiceUrl}). Use browser frame-by-frame analysis or start the Python AI service.`
    );
  }

  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.fileBuffer)], {
    type: params.mimeType || 'video/mp4',
  });
  form.append('file', blob, params.filename || 'video.mp4');
  form.append('camera_id', params.cameraId);
  form.append('confidence', String(params.confidenceThreshold));
  form.append('frame_stride', String(params.frameStride || 5));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5 * 60 * 1000);
  let resp: Response;
  try {
    resp = await fetch(`${env.aiServiceUrl}/detect/video`, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Python video processing failed (${resp.status}): ${errText}`);
  }

  return (await resp.json()) as Record<string, unknown>;
}

export async function fetchPythonHeatmap(
  cameraId: string,
  alpha = 0.55
): Promise<{
  overlayImageBase64: string;
  heatmapOnlyBase64: string;
  framesAccumulated: number;
} | null> {
  const health = await getAiHealthStatus();
  if (!health.pythonYoloConnected) return null;

  try {
    const resp = await fetch(
      `${env.aiServiceUrl}/heatmap/${encodeURIComponent(cameraId)}?alpha=${alpha}`
    );
    if (!resp.ok) return null;
    return (await resp.json()) as {
      overlayImageBase64: string;
      heatmapOnlyBase64: string;
      framesAccumulated: number;
    };
  } catch {
    return null;
  }
}
