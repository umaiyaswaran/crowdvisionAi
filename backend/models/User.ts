import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'operator'], default: 'operator' },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

UserSchema.index({ email: 1 }, { unique: true });

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
