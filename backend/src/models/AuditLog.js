import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actorLogin: { type: String, default: 'system' },
  action: { type: String, required: true },
  target: { type: String, default: '' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
