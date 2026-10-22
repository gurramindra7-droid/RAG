import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  },
  { timestamps: true }
);

// Each company gets its own Chroma collection, so knowledge never leaks across companies.
companySchema.virtual('collectionName').get(function () {
  return `company_${this._id.toString()}`;
});

export default mongoose.model('Company', companySchema);
