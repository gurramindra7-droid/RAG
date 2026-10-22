import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';
import chatRoutes from './routes/chat.js';
import { heartbeat } from './rag/vectorStore.js';
import { warmUp } from './rag/embedder.js';

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  const mongo = mongoose.connection.readyState === 1;
  let chroma = false;
  try {
    await heartbeat();
    chroma = true;
  } catch {}
  res.status(mongo && chroma ? 200 : 503).json({ mongo, chroma, model: config.groq.model });
});

app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/chat', chatRoutes);

// Express 5 forwards async errors here automatically
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: `File larger than ${config.maxFileMb} MB` });
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

await mongoose.connect(config.mongoUri);
console.log('[mongo] connected');
app.listen(config.port, () => console.log(`[api] http://localhost:${config.port}`));
warmUp().catch((e) => console.error('[embedder] failed to load:', e.message));
