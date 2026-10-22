import { Router } from 'express';
import Chat from '../models/Chat.js';
import Document from '../models/Document.js';
import { requireAuth } from '../middleware/auth.js';
import { answerQuestion } from '../rag/pipeline.js';

const router = Router();
router.use(requireAuth);

// Ask a question -> RAG pipeline -> grounded answer + sources
router.post('/ask', async (req, res) => {
  const question = (req.body?.question || '').trim();
  if (!question) return res.status(400).json({ error: 'question is required' });
  if (question.length > 2000) return res.status(400).json({ error: 'Question too long' });

  const companyId = req.user.company._id;
  if (!(await Document.exists({ company: companyId, status: 'ready' }))) {
    return res.status(400).json({ error: 'No documents have been ingested for your company yet.' });
  }

  // last 3 exchanges for follow-up questions
  const history = (await Chat.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(3).lean()).reverse();

  const result = await answerQuestion({
    collectionName: req.user.company.collectionName,
    question,
    history,
  });

  const chat = await Chat.create({ user: req.user._id, company: companyId, question, ...result });
  res.json({ id: chat._id, question, ...result, createdAt: chat.createdAt });
});

router.get('/history', async (req, res) => {
  const chats = await Chat.find({ user: req.user._id }).sort({ createdAt: 1 }).limit(100).lean();
  res.json({ chats });
});

router.delete('/history', async (req, res) => {
  await Chat.deleteMany({ user: req.user._id });
  res.json({ ok: true });
});

export default router;
