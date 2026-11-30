import mongoose from 'mongoose';

const adminUserSchema = new mongoose.Schema({
  githubId: { type: Number, unique: true, sparse: true, index: true },
  githubLogin: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, default: '' },
  avatarUrl: { type: String, default: '' },
  role: { type: String, enum: ['admin', 'viewer'], default: 'viewer' },
  active: { type: Boolean, default: true },
  lastLoginAt: Date
}, { timestamps: true });

export default mongoose.model('AdminUser', adminUserSchema);
