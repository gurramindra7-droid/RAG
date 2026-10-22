import { Router } from 'express';
import Company from '../models/Company.js';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  company: u.company?.name ? { id: u.company._id, name: u.company.name, slug: u.company.slug } : u.company,
});

// The first person to register a company becomes its admin; later sign-ups join as members.
router.post('/register', async (req, res) => {
  const { name, email, password, company } = req.body || {};
  if (!name || !email || !password || !company) {
    return res.status(400).json({ error: 'name, email, password and company are required' });
  }
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (await User.exists({ email: email.toLowerCase() })) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  const slug = slugify(company);
  if (!slug) return res.status(400).json({ error: 'Invalid company name' });
  let comp = await Company.findOne({ slug });
  const isNew = !comp;
  if (isNew) comp = await Company.create({ name: company.trim(), slug });

  const user = await User.create({ name, email, password, company: comp._id, role: isNew ? 'admin' : 'member' });
  user.company = comp;
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password are required' });
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password').populate('company');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
