import mongoose, { Schema } from 'mongoose';

const MonitoringZoneSchema = new Schema(
  {
    cameraId: { type: String, required: true, index: true },
    zoneName: { type: String, required: true, trim: true, maxlength: 120 },
    areaSquareMeters: { type: Number, required: true, min: 1 },
    polygonCoordinates: {
      type: [[Number]],
      default: [
        [0.1, 0.15],
        [0.9, 0.15],
        [0.9, 0.9],
        [0.1, 0.9],
      ],
    },
    crowdThreshold: { type: Number, required: true, min: 1 },
    calibrated: { type: Boolean, default: false },
  },
  { timestamps: true }
);

MonitoringZoneSchema.index({ cameraId: 1 });

export const MonitoringZoneModel =
  mongoose.models.MonitoringZone ||
  mongoose.model('MonitoringZone', MonitoringZoneSchema);
