import mongoose from 'mongoose';

// Metadata about each ingested file. The text chunks + vectors live in ChromaDB.
const documentSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    path: { type: String, required: true }, // relative path inside the uploaded folder
    mimeType: String,
    size: Number,
    chunkCount: { type: Number, default: 0 },
    status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'processing' },
    error: String,
  },
  { timestamps: true }
);

documentSchema.index({ company: 1, path: 1 }, { unique: true });

export default mongoose.model('Document', documentSchema);
