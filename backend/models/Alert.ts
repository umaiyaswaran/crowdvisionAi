import mongoose, { Schema } from 'mongoose';

const AlertSchema = new Schema(
  {
    alertType: { type: String, required: true, trim: true },
    severity: {
      type: String,
      enum: ['medium', 'high', 'critical', 'system'],
      required: true,
    },
    cameraId: { type: String, required: true, index: true },
    cameraName: { type: String, default: 'System' },
    peopleCount: { type: Number, default: 0, min: 0 },
    message: { type: String, required: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['active', 'acknowledged', 'resolved'],
      default: 'active',
    },
    acknowledgedBy: { type: String, default: null },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

AlertSchema.index({ status: 1, createdAt: -1 });
AlertSchema.index({ cameraId: 1, createdAt: -1 });

export const AlertModel = mongoose.models.Alert || mongoose.model('Alert', AlertSchema);
