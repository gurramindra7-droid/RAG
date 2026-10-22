// Bulk-ingest a folder from the server's file system (e.g. a mounted company share).
// Usage: npm run ingest -- <folder> <company-slug>
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { config } from '../config.js';
import Company from '../models/Company.js';
import Document from '../models/Document.js';
import { isSupported } from '../rag/loader.js';
import { ingestFile } from '../rag/pipeline.js';

const [root, slug] = process.argv.slice(2);
if (!root || !slug) {
  console.error('Usage: npm run ingest -- <folder> <company-slug>');
  process.exit(1);
}

async function* walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

await mongoose.connect(config.mongoUri);
const company = await Company.findOne({ slug });
if (!company) {
  console.error(`Company "${slug}" not found. Register a user for it in the app first.`);
  process.exit(1);
}

let ok = 0, failed = 0, skipped = 0;
const base = path.resolve(root);
for await (const full of walk(base)) {
  const rel = path.relative(base, full).split(path.sep).join('/');
  if (!isSupported(rel)) { skipped++; continue; }
  const buffer = await fs.readFile(full);
  const doc = await Document.findOneAndUpdate(
    { company: company._id, path: rel },
    { size: buffer.length, status: 'processing', $unset: { error: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  try {
    const chunkCount = await ingestFile({ collectionName: company.collectionName, docId: doc._id.toString(), filePath: rel, buffer });
    doc.set({ status: 'ready', chunkCount });
    ok++;
    console.log(`✓ ${rel} (${chunkCount} chunks)`);
  } catch (err) {
    doc.set({ status: 'failed', error: err.message });
    failed++;
    console.log(`✗ ${rel}: ${err.message}`);
  }
  await doc.save();
}
console.log(`\nDone: ${ok} ingested, ${failed} failed, ${skipped} skipped (unsupported type).`);
await mongoose.disconnect();
