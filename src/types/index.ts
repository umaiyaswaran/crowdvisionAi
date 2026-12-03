export type UserRole = 'admin' | 'operator';
export type DensityLevel = 'low' | 'medium' | 'high' | 'critical';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Camera {
  id: string;
  cameraName: string;
  location: string;
  cameraType: 'webcam' | 'uploaded_video' | 'rtsp';
  streamConfiguration: {
    streamUrl?: string;
    hasCredentials?: boolean;
  };
  status: 'online' | 'offline' | 'processing' | 'error';
  detectionEnabled: boolean;
  lastConnectedAt: string;
  createdAt: string;
}

export interface MonitoringZone {
  id: string;
  cameraId: string;
  zoneName: string;
  areaSquareMeters: number;
  polygonCoordinates: number[][];
  crowdThreshold: number;
  calibrated: boolean;
}

export interface DetectedBox {
  label: 'person';
  confidence: number;
  bbox: [number, number, number, number];
  normalizedBbox: [number, number, number, number];
}

export interface DetectionResultPayload {
  peopleCount: number;
  averageConfidence: number;
  fps: number;
  width: number;
  height: number;
  detections: DetectedBox[];
  annotatedImageBase64?: string | null;
  engine: 'yolov8-python';
  cameraId: string;
  densityLevel: DensityLevel;
  timestamp: string;
}

export interface DetectionHistoryItem {
  id: string;
  cameraId: string;
  cameraName: string;
  peopleCount: number;
  averageConfidence: number;
  densityLevel: DensityLevel;
  fps: number;
  engine: string;
  sourceType: string;
  timestamp: string;
}

export interface AlertItem {
  id: string;
  alertType: string;
  severity: 'medium' | 'high' | 'critical' | 'system';
  cameraId: string;
  cameraName: string;
  peopleCount: number;
  message: string;
  status: 'active' | 'acknowledged' | 'resolved';
  acknowledgedBy: string | null;
  createdAt: string;
}

export interface OverviewStats {
  totalPeopleDetected: number;
  activeCameras: number;
  totalCameras: number;
  currentCrowdDensity: DensityLevel;
  latestPeopleCount: number;
  activeAlerts: number;
  averageConfidence: number;
  processingFps: number;
  peakCrowdCount: number;
  averageCrowdCount: number;
  totalDetections: number;
  densityDistribution: Array<{ level: string; count: number }>;
  cameraPerformance: {
    active: number;
    inactive: number;
    total: number;
    averageFps: number;
  };
}

export interface AnalyticsSeriesPoint {
  label: string;
  averageCount: number;
  peakCount: number;
  totalPeople: number;
  samples: number;
}

export interface AnalyticsResponse {
  series: AnalyticsSeriesPoint[];
  summary: {
    averageCount: number;
    highestCount: number;
    totalSamples: number;
    peakPeriodLabel: string;
  };
}

export interface SettingsData {
  appName: string;
  themePreference: string;
  aiModel: string;
  confidenceThreshold: number;
  detectionIntervalMs: number;
  frameResolution: string;
  detectionEnabled: boolean;
  densityThresholds: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
  notificationSettings: {
    realTimeToast: boolean;
    soundAlerts: boolean;
    cooldownSeconds: number;
  };
  updatedAt: string;
}

export interface SystemHealth {
  backend: {
    status: string;
    uptimeSec: number;
    timestamp: string;
  };
  database: {
    configured: boolean;
    connected: boolean;
    status: 'connected' | 'disconnected' | 'not_configured' | 'error';
    storageMode: 'mongodb-atlas' | 'unavailable';
    message: string;
    lastCheckedAt: string;
  };
  ai: {
    pythonYoloConnected: boolean;
    pythonYoloUrl: string;
    pythonModel: string | null;
    activeEngine: 'yolov8-python' | 'offline';
    message: string;
    checkedAt: string;
  };
}
