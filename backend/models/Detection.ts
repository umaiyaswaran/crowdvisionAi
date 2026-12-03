import mongoose, { Schema } from 'mongoose';

const DetectionSchema = new Schema({
  cameraId: { type: String, required: true, index: true },
  cameraName: { type: String, default: 'Unknown Camera' },
  peopleCount: { type: Number, required: true, min: 0 },
  averageConfidence: { type: Number, required: true, min: 0, max: 1 },
  densityLevel: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true,
  },
  fps: { type: Number, default: 0 },
  engine: { type: String, default: 'yolov8n' },
  sourceType: { type: String, default: 'image' },
  isDemoData: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now, index: true },
});

DetectionSchema.index({ cameraId: 1, timestamp: -1 });
DetectionSchema.index({ timestamp: -1 });

export const DetectionModel =
  mongoose.models.Detection || mongoose.model('Detection', DetectionSchema);
