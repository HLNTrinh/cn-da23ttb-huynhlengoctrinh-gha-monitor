import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  description: { type: String, default: '', trim: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' }]
}, { timestamps: true });

export default mongoose.model('Team', teamSchema);
