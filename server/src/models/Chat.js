import mongoose from 'mongoose';

// Question/answer history per user (shown in the UI sidebar).
const chatSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    grounded: { type: Boolean, default: true },
    sources: [{ path: String, chunkIndex: Number, score: Number, excerpt: String }],
  },
  { timestamps: true }
);

export default mongoose.model('Chat', chatSchema);
