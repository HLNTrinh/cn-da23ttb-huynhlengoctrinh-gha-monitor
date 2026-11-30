import mongoose from 'mongoose';

const adminAccountSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  active: { type: Boolean, default: true },
  sessionVersion: { type: Number, default: 0 },
  lastLoginAt: Date
}, { timestamps: true });

export default mongoose.model('AdminAccount', adminAccountSchema);
