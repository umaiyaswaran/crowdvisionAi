import mongoose, { Schema } from 'mongoose';

const SettingsSchema = new Schema({
  appName: { type: String, default: 'CrowdVision AI' },
  themePreference: { type: String, default: 'dark-command' },
  aiModel: { type: String, default: 'yolov8n' },
  confidenceThreshold: { type: Number, default: 0.15, min: 0.1, max: 0.95 },
  detectionIntervalMs: { type: Number, default: 1200, min: 250, max: 10000 },
  frameResolution: { type: String, default: '640x480' },
  detectionEnabled: { type: Boolean, default: true },
  densityThresholds: {
    low: { type: Number, default: 5 },
    medium: { type: Number, default: 12 },
    high: { type: Number, default: 22 },
    critical: { type: Number, default: 35 },
  },
  notificationSettings: {
    realTimeToast: { type: Boolean, default: true },
    soundAlerts: { type: Boolean, default: false },
    cooldownSeconds: { type: Number, default: 30 },
  },
  updatedAt: { type: Date, default: Date.now },
});

export const SettingsModel =
  mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);
