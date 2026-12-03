import mongoose, { Schema } from 'mongoose';

const CameraSchema = new Schema(
  {
    cameraName: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 180 },
    cameraType: {
      type: String,
      enum: ['webcam', 'uploaded_video', 'rtsp'],
      default: 'webcam',
    },
    streamConfiguration: {
      streamUrl: { type: String, default: '' },
      hasCredentials: { type: Boolean, default: false },
    },
    status: {
      type: String,
      enum: ['online', 'offline', 'processing', 'error'],
      default: 'online',
    },
    detectionEnabled: { type: Boolean, default: true },
    lastConnectedAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

CameraSchema.index({ status: 1, createdAt: -1 });

export const CameraModel = mongoose.models.Camera || mongoose.model('Camera', CameraSchema);
