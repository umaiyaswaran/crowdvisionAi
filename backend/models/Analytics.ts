import mongoose, { Schema } from 'mongoose';

const AnalyticsSchema = new Schema({
  cameraId: { type: String, required: true, index: true },
  totalPeople: { type: Number, required: true, min: 0 },
  peakCount: { type: Number, required: true, min: 0 },
  averageCount: { type: Number, required: true, min: 0 },
  sampleCount: { type: Number, default: 1, min: 1 },
  date: { type: Date, required: true, index: true },
  isDemoData: { type: Boolean, default: false },
});

AnalyticsSchema.index({ cameraId: 1, date: -1 });

export const AnalyticsModel =
  mongoose.models.Analytics || mongoose.model('Analytics', AnalyticsSchema);
