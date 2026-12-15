import mongoose from 'mongoose';

const alertRuleSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  enabled: { type: Boolean, default: true },
  triggerOn: { type: String, enum: ['failure', 'success', 'any'], default: 'failure' },
  repository: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository', default: null },
  branch: { type: String, default: '', trim: true, maxlength: 200 }
}, { timestamps: true });

export default mongoose.model('AlertRule', alertRuleSchema);
