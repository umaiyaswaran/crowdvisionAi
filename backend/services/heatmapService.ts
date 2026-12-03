export interface HeatmapPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  weight: number;
  timestamp: number;
}

interface CameraHeatmapBuffer {
  points: HeatmapPoint[];
  lastFrameDataUrl: string | null;
  width: number;
  height: number;
  framesAccumulated: number;
  updatedAt: string;
}

const MAX_POINTS_PER_CAMERA = 450;
const cameraBuffers = new Map<string, CameraHeatmapBuffer>();

export function recordHeatmapDetections(
  cameraId: string,
  detections: Array<{ normalizedBbox: [number, number, number, number]; confidence: number }>,
  frameDataUrl?: string | null,
  width = 640,
  height = 360
): void {
  const existing = cameraBuffers.get(cameraId) || {
    points: [],
    lastFrameDataUrl: null,
    width,
    height,
    framesAccumulated: 0,
    updatedAt: new Date().toISOString(),
  };

  const now = Date.now();
  const newPoints: HeatmapPoint[] = detections.map((det) => {
    const [ymin, xmin, ymax, xmax] = det.normalizedBbox;
    return {
      x: Math.max(0, Math.min(1, (xmin + xmax) / 2)),
      y: Math.max(0, Math.min(1, (ymin + ymax) / 2)),
      weight: Math.max(0.4, Math.min(1, det.confidence || 0.7)),
      timestamp: now,
    };
  });

  const merged = [...existing.points, ...newPoints].slice(-MAX_POINTS_PER_CAMERA);
  cameraBuffers.set(cameraId, {
    points: merged,
    lastFrameDataUrl: frameDataUrl || existing.lastFrameDataUrl,
    width: width || existing.width,
    height: height || existing.height,
    framesAccumulated: existing.framesAccumulated + 1,
    updatedAt: new Date().toISOString(),
  });
}

export function getCameraHeatmapBuffer(cameraId: string): CameraHeatmapBuffer | null {
  return cameraBuffers.get(cameraId) || null;
}

export function clearCameraHeatmapBuffer(cameraId: string): void {
  cameraBuffers.delete(cameraId);
}
