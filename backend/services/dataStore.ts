import crypto from 'node:crypto';
import { isMongoConnected } from '../config/db.ts';
import { AlertModel } from '../models/Alert.ts';
import { AnalyticsModel } from '../models/Analytics.ts';
import { CameraModel } from '../models/Camera.ts';
import { DetectionModel } from '../models/Detection.ts';
import { MonitoringZoneModel } from '../models/MonitoringZone.ts';
import { SettingsModel } from '../models/Settings.ts';
import { UserModel } from '../models/User.ts';
import type { DensityLevel, DensityThresholds } from '../utils/density.ts';
import { DEFAULT_DENSITY_THRESHOLDS } from '../utils/density.ts';
import { toSafeCamera } from '../utils/sanitize.ts';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'operator';
  createdAt: string;
}

export interface StoredCamera {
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

export interface StoredDetection {
  id: string;
  cameraId: string;
  cameraName: string;
  peopleCount: number;
  averageConfidence: number;
  densityLevel: DensityLevel;
  fps: number;
  engine: string;
  sourceType: string;
  isDemoData: boolean;
  timestamp: string;
}

export interface StoredAlert {
  id: string;
  alertType: string;
  severity: 'medium' | 'high' | 'critical' | 'system';
  cameraId: string;
  cameraName: string;
  peopleCount: number;
  message: string;
  status: 'active' | 'acknowledged' | 'resolved';
  acknowledgedBy: string | null;
  isDemoData: boolean;
  createdAt: string;
}

export interface StoredAnalytics {
  id: string;
  cameraId: string;
  totalPeople: number;
  peakCount: number;
  averageCount: number;
  sampleCount: number;
  date: string;
  isDemoData: boolean;
}

export interface StoredZone {
  id: string;
  cameraId: string;
  zoneName: string;
  areaSquareMeters: number;
  polygonCoordinates: number[][];
  crowdThreshold: number;
  calibrated: boolean;
}

export interface StoredSettings {
  appName: string;
  themePreference: string;
  aiModel: string;
  confidenceThreshold: number;
  detectionIntervalMs: number;
  frameResolution: string;
  detectionEnabled: boolean;
  densityThresholds: DensityThresholds;
  notificationSettings: {
    realTimeToast: boolean;
    soundAlerts: boolean;
    cooldownSeconds: number;
  };
  updatedAt: string;
}

interface LocalStoreSchema {
  users: StoredUser[];
  cameras: StoredCamera[];
  detections: StoredDetection[];
  alerts: StoredAlert[];
  analytics: StoredAnalytics[];
  zones: StoredZone[];
  settings: StoredSettings;
}

function readLocalStore(): LocalStoreSchema {
  throw new Error('MongoDB is temporarily unavailable. Retry the request when the connection is restored.');
}

function writeLocalStore(_data: LocalStoreSchema): never {
  throw new Error('MongoDB is required. Local file storage is disabled.');
}

function mapDocId<T extends { _id?: unknown; id?: string }>(doc: T): T & { id: string } {
  const obj = typeof (doc as { toObject?: () => unknown }).toObject === 'function'
    ? ((doc as unknown as { toObject: () => Record<string, unknown> }).toObject())
    : ({ ...doc } as Record<string, unknown>);
  const id = String(obj._id || obj.id || '');
  delete obj._id;
  delete obj.__v;
  return { ...obj, id } as T & { id: string };
}

// ======================== USERS ========================
export async function countUsers(): Promise<number> {
  if (isMongoConnected()) {
    return UserModel.countDocuments();
  }
  return readLocalStore().users.length;
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const norm = email.trim().toLowerCase();
  if (isMongoConnected()) {
    const doc = await UserModel.findOne({ email: norm }).lean();
    if (!doc) return null;
    const mapped = mapDocId(doc as Record<string, unknown>);
    return {
      id: mapped.id,
      name: String(mapped.name),
      email: String(mapped.email),
      passwordHash: String(mapped.passwordHash),
      role: mapped.role === 'admin' ? 'admin' : 'operator',
      createdAt: new Date(String(mapped.createdAt || Date.now())).toISOString(),
    };
  }
  return readLocalStore().users.find((u) => u.email === norm) || null;
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  if (isMongoConnected()) {
    const doc = await UserModel.findById(id).lean().catch(() => null);
    if (!doc) return null;
    const mapped = mapDocId(doc as Record<string, unknown>);
    return {
      id: mapped.id,
      name: String(mapped.name),
      email: String(mapped.email),
      passwordHash: String(mapped.passwordHash),
      role: mapped.role === 'admin' ? 'admin' : 'operator',
      createdAt: new Date(String(mapped.createdAt || Date.now())).toISOString(),
    };
  }
  return readLocalStore().users.find((u) => u.id === id) || null;
}

export async function createUserRecord(input: {
  name: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'operator';
}): Promise<StoredUser> {
  const normEmail = input.email.trim().toLowerCase();
  if (isMongoConnected()) {
    const created = await UserModel.create({
      name: input.name,
      email: normEmail,
      passwordHash: input.passwordHash,
      role: input.role,
    });
    const mapped = mapDocId(created.toObject());
    return {
      id: mapped.id,
      name: String(mapped.name),
      email: String(mapped.email),
      passwordHash: String(mapped.passwordHash),
      role: mapped.role === 'admin' ? 'admin' : 'operator',
      createdAt: new Date(String(mapped.createdAt || Date.now())).toISOString(),
    };
  }

  const store = readLocalStore();
  const user: StoredUser = {
    id: crypto.randomUUID(),
    name: input.name,
    email: normEmail,
    passwordHash: input.passwordHash,
    role: input.role,
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  writeLocalStore(store);
  return user;
}

export async function updateUserPasswordHash(userId: string, passwordHash: string): Promise<boolean> {
  if (isMongoConnected()) {
    const res = await UserModel.findByIdAndUpdate(userId, { passwordHash });
    return Boolean(res);
  }
  const store = readLocalStore();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return false;
  store.users[idx].passwordHash = passwordHash;
  writeLocalStore(store);
  return true;
}

export async function listUsersSafe(): Promise<Array<Omit<StoredUser, 'passwordHash'>>> {
  if (isMongoConnected()) {
    const docs = await UserModel.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
    return docs.map((d) => {
      const m = mapDocId(d as Record<string, unknown>);
      return {
        id: m.id,
        name: String(m.name),
        email: String(m.email),
        role: m.role === 'admin' ? 'admin' : 'operator',
        createdAt: new Date(String(m.createdAt || Date.now())).toISOString(),
      };
    });
  }
  return readLocalStore().users.map(({ passwordHash: _ph, ...rest }) => rest);
}

// ======================== CAMERAS ========================
export async function listCameras(): Promise<StoredCamera[]> {
  if (isMongoConnected()) {
    const docs = await CameraModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => {
      const m = mapDocId(d as Record<string, unknown>);
      return toSafeCamera(m as unknown as StoredCamera);
    });
  }
  return readLocalStore().cameras.map((c) => toSafeCamera(c));
}

export async function getCameraById(id: string): Promise<StoredCamera | null> {
  if (isMongoConnected()) {
    const doc = await CameraModel.findById(id).lean().catch(() => null);
    if (!doc) return null;
    return toSafeCamera(mapDocId(doc as Record<string, unknown>) as unknown as StoredCamera);
  }
  const found = readLocalStore().cameras.find((c) => c.id === id);
  return found ? toSafeCamera(found) : null;
}

export async function createCameraRecord(
  input: Omit<StoredCamera, 'id' | 'createdAt' | 'lastConnectedAt'>
): Promise<StoredCamera> {
  if (isMongoConnected()) {
    const created = await CameraModel.create(input);
    return toSafeCamera(mapDocId(created.toObject()) as unknown as StoredCamera);
  }
  const store = readLocalStore();
  const cam: StoredCamera = {
    ...input,
    id: `cam-${crypto.randomUUID().slice(0, 8)}`,
    lastConnectedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  store.cameras.unshift(cam);
  writeLocalStore(store);
  return toSafeCamera(cam);
}

export async function updateCameraRecord(
  id: string,
  updates: Partial<StoredCamera>
): Promise<StoredCamera | null> {
  if (isMongoConnected()) {
    const updated = await CameraModel.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    })
      .lean()
      .catch(() => null);
    if (!updated) return null;
    return toSafeCamera(mapDocId(updated as Record<string, unknown>) as unknown as StoredCamera);
  }
  const store = readLocalStore();
  const idx = store.cameras.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  store.cameras[idx] = { ...store.cameras[idx], ...updates };
  writeLocalStore(store);
  return toSafeCamera(store.cameras[idx]);
}

export async function deleteCameraRecord(id: string): Promise<boolean> {
  if (isMongoConnected()) {
    const deleted = await CameraModel.findByIdAndDelete(id).catch(() => null);
    return Boolean(deleted);
  }
  const store = readLocalStore();
  const before = store.cameras.length;
  store.cameras = store.cameras.filter((c) => c.id !== id);
  if (store.cameras.length === before) return false;
  writeLocalStore(store);
  return true;
}

// ======================== MONITORING ZONES ========================
export async function listZones(cameraId?: string): Promise<StoredZone[]> {
  if (isMongoConnected()) {
    const query = cameraId ? { cameraId } : {};
    const docs = await MonitoringZoneModel.find(query).lean();
    return docs.map((d) => mapDocId(d as Record<string, unknown>) as unknown as StoredZone);
  }
  const zones = readLocalStore().zones;
  return cameraId ? zones.filter((z) => z.cameraId === cameraId) : zones;
}

export async function upsertZone(input: Omit<StoredZone, 'id'> & { id?: string }): Promise<StoredZone> {
  if (isMongoConnected()) {
    if (input.id) {
      const updated = await MonitoringZoneModel.findByIdAndUpdate(input.id, input, {
        new: true,
      }).lean();
      if (updated) return mapDocId(updated as Record<string, unknown>) as unknown as StoredZone;
    }
    const created = await MonitoringZoneModel.create(input);
    return mapDocId(created.toObject()) as unknown as StoredZone;
  }
  const store = readLocalStore();
  if (input.id) {
    const idx = store.zones.findIndex((z) => z.id === input.id);
    if (idx !== -1) {
      store.zones[idx] = { ...store.zones[idx], ...input, id: input.id };
      writeLocalStore(store);
      return store.zones[idx];
    }
  }
  const zone: StoredZone = {
    ...input,
    id: `zone-${crypto.randomUUID().slice(0, 8)}`,
  };
  store.zones.push(zone);
  writeLocalStore(store);
  return zone;
}

export async function deleteZone(id: string): Promise<boolean> {
  if (isMongoConnected()) {
    const res = await MonitoringZoneModel.findByIdAndDelete(id).catch(() => null);
    return Boolean(res);
  }
  const store = readLocalStore();
  const before = store.zones.length;
  store.zones = store.zones.filter((z) => z.id !== id);
  writeLocalStore(store);
  return store.zones.length < before;
}

// ======================== DETECTIONS ========================
export async function recordDetectionSummary(
  input: Omit<StoredDetection, 'id' | 'timestamp'>
): Promise<StoredDetection> {
  const nowIso = new Date().toISOString();
  if (isMongoConnected()) {
    const created = await DetectionModel.create({
      ...input,
      timestamp: new Date(nowIso),
    });
    // Roll up daily Analytics collection atomically
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const existingDay = await AnalyticsModel.findOne({
      cameraId: input.cameraId,
      date: dayStart,
      isDemoData: { $ne: true },
    });
    if (existingDay) {
      const newSamples = existingDay.sampleCount + 1;
      const newTotal = existingDay.totalPeople + input.peopleCount;
      existingDay.sampleCount = newSamples;
      existingDay.totalPeople = newTotal;
      existingDay.peakCount = Math.max(existingDay.peakCount, input.peopleCount);
      existingDay.averageCount = Number((newTotal / newSamples).toFixed(2));
      existingDay.isDemoData = false;
      await existingDay.save();
    } else {
      await AnalyticsModel.create({
        cameraId: input.cameraId,
        totalPeople: input.peopleCount,
        peakCount: input.peopleCount,
        averageCount: input.peopleCount,
        sampleCount: 1,
        date: dayStart,
        isDemoData: false,
      });
    }
    return mapDocId(created.toObject()) as unknown as StoredDetection;
  }

  const store = readLocalStore();
  const entry: StoredDetection = {
    ...input,
    id: `det-${crypto.randomUUID().slice(0, 10)}`,
    timestamp: nowIso,
  };
  store.detections.unshift(entry);
  if (store.detections.length > 500) {
    store.detections = store.detections.slice(0, 500);
  }

  // Update daily analytics summary
  const todayKey = nowIso.slice(0, 10);
  const existingIdx = store.analytics.findIndex(
    (a) => a.cameraId === input.cameraId && a.date.slice(0, 10) === todayKey && !a.isDemoData
  );
  if (existingIdx !== -1) {
    const cur = store.analytics[existingIdx];
    const samples = cur.sampleCount + 1;
    const total = cur.totalPeople + input.peopleCount;
    store.analytics[existingIdx] = {
      ...cur,
      sampleCount: samples,
      totalPeople: total,
      peakCount: Math.max(cur.peakCount, input.peopleCount),
      averageCount: Number((total / samples).toFixed(2)),
    };
  } else {
    store.analytics.push({
      id: `ana-${crypto.randomUUID().slice(0, 8)}`,
      cameraId: input.cameraId,
      totalPeople: input.peopleCount,
      peakCount: input.peopleCount,
      averageCount: input.peopleCount,
      sampleCount: 1,
      date: nowIso,
      isDemoData: false,
    });
  }

  writeLocalStore(store);
  return entry;
}

export async function listDetectionHistory(params: {
  cameraId?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: StoredDetection[]; total: number; page: number; totalPages: number }> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.max(1, Math.min(100, params.limit || 20));

  if (isMongoConnected()) {
    const query: Record<string, unknown> = { isDemoData: { $ne: true } };
    if (params.cameraId) query.cameraId = params.cameraId;
    const [total, docs] = await Promise.all([
      DetectionModel.countDocuments(query),
      DetectionModel.find(query)
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    return {
      items: docs.map((d) => mapDocId(d as Record<string, unknown>) as unknown as StoredDetection),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  const all = readLocalStore().detections.filter((d) =>
    params.cameraId ? d.cameraId === params.cameraId : true
  );
  const total = all.length;
  const start = (page - 1) * limit;
  return {
    items: all.slice(start, start + limit),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

// ======================== ALERTS ========================
export async function createAlertRecord(
  input: Omit<StoredAlert, 'id' | 'createdAt' | 'acknowledgedBy'>
): Promise<StoredAlert> {
  if (isMongoConnected()) {
    const created = await AlertModel.create({
      ...input,
      acknowledgedBy: null,
    });
    return mapDocId(created.toObject()) as unknown as StoredAlert;
  }

  const store = readLocalStore();
  const alert: StoredAlert = {
    ...input,
    id: `alt-${crypto.randomUUID().slice(0, 8)}`,
    acknowledgedBy: null,
    createdAt: new Date().toISOString(),
  };
  store.alerts.unshift(alert);
  writeLocalStore(store);
  return alert;
}

export async function listAlerts(params: {
  severity?: string;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: StoredAlert[];
  total: number;
  activeCount: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.max(1, Math.min(100, params.limit || 25));

  if (isMongoConnected()) {
    const filter: Record<string, unknown> = {};
    filter.isDemoData = { $ne: true };
    if (params.severity && params.severity !== 'all') filter.severity = params.severity;
    if (params.status && params.status !== 'all') filter.status = params.status;
    if (params.dateFrom || params.dateTo) {
      const range: Record<string, Date> = {};
      if (params.dateFrom) range.$gte = new Date(params.dateFrom);
      if (params.dateTo) range.$lte = new Date(params.dateTo);
      filter.createdAt = range;
    }
    if (params.search) {
      const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { alertType: { $regex: escaped, $options: 'i' } },
        { cameraName: { $regex: escaped, $options: 'i' } },
        { message: { $regex: escaped, $options: 'i' } },
      ];
    }

    const [total, activeCount, docs] = await Promise.all([
      AlertModel.countDocuments(filter),
      AlertModel.countDocuments({ status: 'active', isDemoData: { $ne: true } }),
      AlertModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return {
      items: docs.map((d) => mapDocId(d as Record<string, unknown>) as unknown as StoredAlert),
      total,
      activeCount,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  const all = readLocalStore().alerts;
  const activeCount = all.filter((a) => a.status === 'active').length;
  const searchLower = (params.search || '').toLowerCase();

  const filtered = all.filter((a) => {
    if (params.severity && params.severity !== 'all' && a.severity !== params.severity)
      return false;
    if (params.status && params.status !== 'all' && a.status !== params.status)
      return false;
    if (params.dateFrom && new Date(a.createdAt) < new Date(params.dateFrom))
      return false;
    if (params.dateTo && new Date(a.createdAt) > new Date(params.dateTo))
      return false;
    if (searchLower) {
      const hay = `${a.alertType} ${a.cameraName} ${a.message}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const start = (page - 1) * limit;
  return {
    items: filtered.slice(start, start + limit),
    total,
    activeCount,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function updateAlertStatus(
  id: string,
  status: 'acknowledged' | 'resolved',
  actorName: string
): Promise<StoredAlert | null> {
  if (isMongoConnected()) {
    const update: Record<string, unknown> = { status };
    if (status === 'acknowledged') update.acknowledgedBy = actorName;
    const updated = await AlertModel.findByIdAndUpdate(id, update, { new: true })
      .lean()
      .catch(() => null);
    if (!updated) return null;
    return mapDocId(updated as Record<string, unknown>) as unknown as StoredAlert;
  }

  const store = readLocalStore();
  const idx = store.alerts.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  store.alerts[idx].status = status;
  if (status === 'acknowledged') {
    store.alerts[idx].acknowledgedBy = actorName;
  }
  writeLocalStore(store);
  return store.alerts[idx];
}

export async function deleteAlertRecord(id: string): Promise<boolean> {
  if (isMongoConnected()) {
    const deleted = await AlertModel.findByIdAndDelete(id).catch(() => null);
    return Boolean(deleted);
  }
  const store = readLocalStore();
  const before = store.alerts.length;
  store.alerts = store.alerts.filter((a) => a.id !== id);
  writeLocalStore(store);
  return store.alerts.length < before;
}

// ======================== SETTINGS ========================
export async function getSettings(): Promise<StoredSettings> {
  if (isMongoConnected()) {
    let doc = await SettingsModel.findOne().lean();
    if (!doc) {
      const created = await SettingsModel.create({});
      doc = created.toObject();
    }
    const m = mapDocId(doc as Record<string, unknown>);
    return {
      appName: String(m.appName || 'CrowdVision AI'),
      themePreference: String(m.themePreference || 'dark-command'),
      aiModel: String(m.aiModel || 'yolov8n'),
      confidenceThreshold: Number(m.confidenceThreshold ?? 0.15),
      detectionIntervalMs: Number(m.detectionIntervalMs ?? 1200),
      frameResolution: String(m.frameResolution || '640x480'),
      detectionEnabled: Boolean(m.detectionEnabled ?? true),
      densityThresholds: (m.densityThresholds as DensityThresholds) || DEFAULT_DENSITY_THRESHOLDS,
      notificationSettings: (m.notificationSettings as StoredSettings['notificationSettings']) || {
        realTimeToast: true,
        soundAlerts: false,
        cooldownSeconds: 30,
      },
      updatedAt: new Date(String(m.updatedAt || Date.now())).toISOString(),
    };
  }
  return readLocalStore().settings;
}

export async function updateSettingsRecord(
  patch: Partial<StoredSettings>
): Promise<StoredSettings> {
  const current = await getSettings();
  const merged: StoredSettings = {
    ...current,
    ...patch,
    densityThresholds: {
      ...current.densityThresholds,
      ...(patch.densityThresholds || {}),
    },
    notificationSettings: {
      ...current.notificationSettings,
      ...(patch.notificationSettings || {}),
    },
    updatedAt: new Date().toISOString(),
  };

  if (isMongoConnected()) {
    const existing = await SettingsModel.findOne();
    if (existing) {
      Object.assign(existing, merged);
      await existing.save();
    } else {
      await SettingsModel.create(merged);
    }
    return merged;
  }

  const store = readLocalStore();
  store.settings = merged;
  writeLocalStore(store);
  return merged;
}

// ======================== ANALYTICS AGGREGATIONS ========================
export async function getOverviewSummary(): Promise<{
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
  containsDemoData: boolean;
}> {
  if (isMongoConnected()) {
    const [cameras, activeAlerts, agg, latestDet, distAgg] = await Promise.all([
      CameraModel.find().lean(),
      AlertModel.countDocuments({ status: 'active', isDemoData: { $ne: true } }),
      DetectionModel.aggregate([
        { $match: { isDemoData: { $ne: true } } },
        {
          $group: {
            _id: null,
            totalPeople: { $sum: '$peopleCount' },
            avgConfidence: { $avg: '$averageConfidence' },
            avgFps: { $avg: '$fps' },
            peakCount: { $max: '$peopleCount' },
            avgCount: { $avg: '$peopleCount' },
            totalDetections: { $sum: 1 },
          },
        },
      ]),
      DetectionModel.findOne({ isDemoData: { $ne: true } }).sort({ timestamp: -1 }).lean(),
      DetectionModel.aggregate([
        { $match: { isDemoData: { $ne: true } } },
        { $group: { _id: '$densityLevel', count: { $sum: 1 } } },
      ]),
    ]);

    const stats = agg[0] || {
      totalPeople: 0,
      avgConfidence: 0,
      avgFps: 0,
      peakCount: 0,
      avgCount: 0,
      totalDetections: 0,
    };
    const activeCameras = cameras.filter((c) => c.status === 'online' || c.status === 'processing').length;
    const distMap = new Map<string, number>();
    for (const row of distAgg) {
      distMap.set(String(row._id), Number(row.count));
    }

    return {
      totalPeopleDetected: stats.totalPeople || 0,
      activeCameras,
      totalCameras: cameras.length,
      currentCrowdDensity: (latestDet?.densityLevel as DensityLevel) || 'low',
      latestPeopleCount: latestDet?.peopleCount || 0,
      activeAlerts,
      averageConfidence: Number((stats.avgConfidence || 0).toFixed(4)),
      processingFps: Number((stats.avgFps || 0).toFixed(1)),
      peakCrowdCount: stats.peakCount || 0,
      averageCrowdCount: Number((stats.avgCount || 0).toFixed(1)),
      totalDetections: stats.totalDetections || 0,
      densityDistribution: [
        { level: 'Low', count: distMap.get('low') || 0 },
        { level: 'Medium', count: distMap.get('medium') || 0 },
        { level: 'High', count: distMap.get('high') || 0 },
        { level: 'Critical', count: distMap.get('critical') || 0 },
      ],
      containsDemoData: false,
    };
  }

  const store = readLocalStore();
  const dets = store.detections;
  const totalPeopleDetected = dets.reduce((s, d) => s + d.peopleCount, 0);
  const activeCameras = store.cameras.filter(
    (c) => c.status === 'online' || c.status === 'processing'
  ).length;
  const activeAlerts = store.alerts.filter((a) => a.status === 'active').length;
  const avgConf =
    dets.length > 0
      ? dets.reduce((s, d) => s + d.averageConfidence, 0) / dets.length
      : 0;
  const avgFps =
    dets.length > 0 ? dets.reduce((s, d) => s + d.fps, 0) / dets.length : 0;
  const peakCount = dets.reduce((m, d) => Math.max(m, d.peopleCount), 0);
  const avgCount = dets.length > 0 ? totalPeopleDetected / dets.length : 0;
  const latest = dets[0];

  const dist = { low: 0, medium: 0, high: 0, critical: 0 };
  for (const d of dets) {
    dist[d.densityLevel] = (dist[d.densityLevel] || 0) + 1;
  }

  return {
    totalPeopleDetected,
    activeCameras,
    totalCameras: store.cameras.length,
    currentCrowdDensity: latest?.densityLevel || 'low',
    latestPeopleCount: latest?.peopleCount || 0,
    activeAlerts,
    averageConfidence: Number(avgConf.toFixed(4)),
    processingFps: Number(avgFps.toFixed(1)),
    peakCrowdCount: peakCount,
    averageCrowdCount: Number(avgCount.toFixed(1)),
    totalDetections: dets.length,
    densityDistribution: [
      { level: 'Low', count: dist.low },
      { level: 'Medium', count: dist.medium },
      { level: 'High', count: dist.high },
      { level: 'Critical', count: dist.critical },
    ],
    containsDemoData: dets.some((d) => d.isDemoData),
  };
}

export async function getAnalyticsSeries(params: {
  granularity: 'hourly' | 'daily' | 'weekly' | 'monthly';
  cameraId?: string;
  days?: number;
  dateFrom?: string;
  dateTo?: string;
}): Promise<{
  series: Array<{
    label: string;
    averageCount: number;
    peakCount: number;
    totalPeople: number;
    samples: number;
    isDemoData: boolean;
  }>;
  summary: {
    averageCount: number;
    highestCount: number;
    totalSamples: number;
    peakPeriodLabel: string;
  };
  containsDemoData: boolean;
}> {
  const fromDate = params.dateFrom
    ? new Date(params.dateFrom)
    : new Date(Date.now() - (params.days || 14) * 86_400_000);
  const toDate = params.dateTo ? new Date(params.dateTo) : new Date();

  if (isMongoConnected()) {
    const match: Record<string, unknown> = {
      timestamp: { $gte: fromDate, $lte: toDate },
      isDemoData: { $ne: true },
    };
    if (params.cameraId && params.cameraId !== 'all') {
      match.cameraId = params.cameraId;
    }

    const formatMap = {
      hourly: '%Y-%m-%d %H:00',
      daily: '%Y-%m-%d',
      weekly: '%Y-W%V',
      monthly: '%Y-%m',
    };

    const agg = await DetectionModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            $dateToString: {
              format: formatMap[params.granularity],
              date: '$timestamp',
            },
          },
          averageCount: { $avg: '$peopleCount' },
          peakCount: { $max: '$peopleCount' },
          totalPeople: { $sum: '$peopleCount' },
          samples: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const series = agg.map((row) => ({
      label: String(row._id),
      averageCount: Number(Number(row.averageCount || 0).toFixed(1)),
      peakCount: Number(row.peakCount || 0),
      totalPeople: Number(row.totalPeople || 0),
      samples: Number(row.samples || 0),
      isDemoData: false,
    }));

    const highest = series.reduce(
      (best, cur) => (cur.peakCount > best.peakCount ? cur : best),
      { label: 'N/A', peakCount: 0 }
    );
    const avg =
      series.length > 0
        ? Number(
            (
              series.reduce((s, r) => s + r.averageCount, 0) / series.length
            ).toFixed(1)
          )
        : 0;

    return {
      series,
      summary: {
        averageCount: avg,
        highestCount: highest.peakCount,
        totalSamples: series.reduce((s, r) => s + r.samples, 0),
        peakPeriodLabel: highest.label,
      },
      containsDemoData: false,
    };
  }

  const store = readLocalStore();
  const buckets = new Map<
    string,
    { sum: number; peak: number; count: number; isDemo: boolean }
  >();

  const sourceList =
    params.granularity === 'hourly'
      ? store.detections.map((d) => ({
          date: d.timestamp,
          cameraId: d.cameraId,
          avg: d.peopleCount,
          peak: d.peopleCount,
          total: d.peopleCount,
          samples: 1,
          isDemo: d.isDemoData,
        }))
      : [
          ...store.analytics.map((a) => ({
            date: a.date,
            cameraId: a.cameraId,
            avg: a.averageCount,
            peak: a.peakCount,
            total: a.totalPeople,
            samples: a.sampleCount,
            isDemo: a.isDemoData,
          })),
        ];

  for (const item of sourceList) {
    const dt = new Date(item.date);
    if (dt < fromDate || dt > toDate) continue;
    if (params.cameraId && params.cameraId !== 'all' && item.cameraId !== params.cameraId)
      continue;

    let label = item.date.slice(0, 10);
    if (params.granularity === 'hourly') {
      label = `${dt.getHours().toString().padStart(2, '0')}:00`;
    } else if (params.granularity === 'weekly') {
      const startOfYear = new Date(dt.getFullYear(), 0, 1);
      const week = Math.ceil(
        ((dt.getTime() - startOfYear.getTime()) / 86_400_000 + startOfYear.getDay() + 1) / 7
      );
      label = `${dt.getFullYear()}-W${String(week).padStart(2, '0')}`;
    } else if (params.granularity === 'monthly') {
      label = item.date.slice(0, 7);
    }

    const prev = buckets.get(label) || { sum: 0, peak: 0, count: 0, isDemo: true };
    buckets.set(label, {
      sum: prev.sum + item.avg,
      peak: Math.max(prev.peak, item.peak),
      count: prev.count + 1,
      isDemo: prev.isDemo && item.isDemo,
    });
  }

  const series = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, b]) => ({
      label,
      averageCount: Number((b.sum / b.count).toFixed(1)),
      peakCount: b.peak,
      totalPeople: Math.round(b.sum),
      samples: b.count,
      isDemoData: b.isDemo,
    }));

  const highest = series.reduce(
    (best, cur) => (cur.peakCount > best.peakCount ? cur : best),
    { label: 'N/A', peakCount: 0 }
  );
  const avg =
    series.length > 0
      ? Number(
          (
            series.reduce((s, r) => s + r.averageCount, 0) / series.length
          ).toFixed(1)
        )
      : 0;

  return {
    series,
    summary: {
      averageCount: avg,
      highestCount: highest.peakCount,
      totalSamples: series.reduce((s, r) => s + r.samples, 0),
      peakPeriodLabel: highest.label,
    },
    containsDemoData: series.some((s) => s.isDemoData),
  };
}
