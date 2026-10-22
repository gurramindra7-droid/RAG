import { Router } from 'express';
import multer from 'multer';
import Document from '../models/Document.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { isSupported, SUPPORTED_EXTENSIONS } from '../rag/loader.js';
import { ingestFile, removeFile } from '../rag/pipeline.js';
import { config } from '../config.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileMb * 1024 * 1024, files: 500 },
});

router.use(requireAuth);

router.get('/', async (req, res) => {
  const docs = await Document.find({ company: req.user.company._id }).sort({ path: 1 }).lean();
  res.json({ documents: docs, supported: SUPPORTED_EXTENSIONS });
});

/**
 * Upload files or a whole folder. The client sends each file under "files" and a
 * parallel "paths" field holding its relative path (e.g. "HR/policies/leave.pdf"),
 * so the company's folder structure is preserved.
 */
router.post('/upload', requireAdmin, upload.array('files'), async (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ error: 'No files uploaded' });
  const paths = [].concat(req.body.paths || []);
  const collectionName = req.user.company.collectionName;

  const results = [];
  for (const [i, file] of files.entries()) {
    const filePath = (paths[i] || file.originalname).replace(/\\/g, '/');
    if (!isSupported(filePath)) {
      results.push({ path: filePath, status: 'skipped', error: 'Unsupported file type' });
      continue;
    }
    const doc = await Document.findOneAndUpdate(
      { company: req.user.company._id, path: filePath },
      {
        uploadedBy: req.user._id,
        mimeType: file.mimetype,
        size: file.size,
        status: 'processing',
        $unset: { error: 1 },
      },
      { upsert: true, returnDocument: 'after' }
    );
    try {
      const chunkCount = await ingestFile({
        collectionName,
        docId: doc._id.toString(),
        filePath,
        buffer: file.buffer,
      });
      doc.set({ status: 'ready', chunkCount });
      await doc.save();
      results.push({ path: filePath, status: 'ready', chunkCount });
    } catch (err) {
      console.error(`[ingest] ${filePath}:`, err.message);
      doc.set({ status: 'failed', error: err.message });
      await doc.save();
      results.push({ path: filePath, status: 'failed', error: err.message });
    }
  }
  res.json({ results });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, company: req.user.company._id });
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  await removeFile(req.user.company.collectionName, doc._id.toString());
  await doc.deleteOne();
  res.json({ ok: true });
});

export default router;
