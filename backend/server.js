import dns from 'node:dns';
if (!process.env.RENDER) dns.setServers(['8.8.8.8', '1.1.1.1']); // only for some home networks; Render does not need it
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Product } from './models.js';
import { chat } from './chat.js';
import { shop, stripeWebhook } from './shop.js';
import { aiTools } from './aitools.js';
import { reviews } from './reviews.js';
import { adminTools } from './admin.js';
import { marketing } from './marketing.js';
import { blog } from './blog.js';
import { returns } from './returns.js';
import { accounts, createUser, sendVerification } from './accounts.js';
import { chartFor } from './sizecharts.js';
import { sendWelcome } from './mail.js';
import { cleanProduct } from './productdata.js';
import { applySales, cardOptions } from './pricing.js';
import helmet from 'helmet';

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy
for (const k of ['MONGODB_URI', 'JWT_SECRET']) if (!process.env[k]) { console.error(`Missing ${k} in backend/.env`); process.exit(1); }
app.use(helmet({ frameguard: { action: 'deny' }, crossOriginResourcePolicy: { policy: 'cross-origin' } })); // security headers
app.use(cors({ origin: String(process.env.CLIENT_URL).split(',').map((s) => s.trim()) }));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), stripeWebhook); // needs the raw body: keep it above express.json()
app.use(express.json({ limit: '1mb' }));

// General guard: one visitor can send only so many requests per minute (RATE_LIMIT, default 300). Login has its own, stricter limit below.
const seen = new Map();
setInterval(() => seen.clear(), 60000).unref();
app.use('/api', (req, res, next) => {
  const max = Number(process.env.RATE_LIMIT) || 300;
  const n = (seen.get(req.ip) || 0) + 1; seen.set(req.ip, n);
  n > max ? res.status(429).json({ error: 'Too many requests. Please slow down for a minute.' }) : next();
});

// Slow down password guessing: 10 login/signup tries per minute per visitor
const tries = new Map();
setInterval(() => tries.clear(), 60000).unref();
const slow = (req, res, next) => {
  const n = (tries.get(req.ip) || 0) + 1; tries.set(req.ip, n);
  n > 10 ? fail(res, 429, 'Too many attempts. Please wait a minute.') : next();
};

const fail = (res, code, error) => res.status(code).json({ error });
const session = (u) => ({
  token: jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' }),
  name: u.name, role: u.role,
});
function auth(req, res, next) {
  try {
    req.user = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch { fail(res, 401, 'Please log in'); }
}
const admin = (req, res, next) => req.user.role === 'admin' ? next() : fail(res, 403, 'Admins only');

// ---- Login ----
app.post('/api/signup', slow, async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || String(password || '').length < 8) return fail(res, 400, 'Name, email and 8+ character password required');
  if (await User.findOne({ email: String(email).toLowerCase() })) return fail(res, 400, 'Email already used');
  try {
    const user = await createUser({ name: String(name).trim().slice(0, 60), email, passwordHash: await bcrypt.hash(String(password), 10) }, req.body.ref);
    sendWelcome(user);
    sendVerification(user);
    res.status(201).json(session(user));
  } catch (e) { fail(res, 400, e.code === 11000 ? 'Email already used' : e.message); }
});
app.post('/api/login', slow, async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase() });
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.passwordHash)))
    return fail(res, 401, 'Wrong email or password');
  res.json(session(user));
});

// ---- Products ----
app.get('/api/products', async (req, res) => {
  const { category, q, size, max, sort } = req.query;
  const filter = {};
  if (category) filter.categories = String(category);
  if (q) filter.name = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (size) filter.variants = { $elemMatch: { size: String(size), stock: { $gt: 0 } } };
  if (Number(max) > 0) filter.price = { $lte: Number(max) };
  const order = sort === 'low' ? { price: 1, _id: 1 } : sort === 'high' ? { price: -1, _id: 1 } : { createdAt: -1, _id: 1 };
  // The shop asks for pages (?limit=24&skip=0) with only the fields a product card needs: much faster than sending all products.
  // Admin pages and the sitemap send no limit and still get everything.
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 0, 0), 100);
  let cursor = Product.find(filter).sort(order);
  if (limit) {
    cursor = cursor.select('name price comparePrice image categories variants.size variants.color variants.stock').skip(Math.max(parseInt(req.query.skip) || 0, 0)).limit(limit);
    res.set('Cache-Control', 'public, max-age=20');
    return res.json((await applySales(await cursor.lean())).map(cardOptions));
  }
  res.json(await cursor.lean());
});
app.get('/api/products/:id', async (req, res) => {
  const p = mongoose.isValidObjectId(req.params.id) && await Product.findById(req.params.id);
  p ? res.json({ ...(await applySales(p)), sizeChartRows: chartFor(p) }) : fail(res, 404, 'Product not found');
});
app.post('/api/products', auth, admin, async (req, res) => {
  try { res.status(201).json(await Product.create(cleanProduct(req.body))); } catch (e) { fail(res, 400, e.message); }
});
app.put('/api/products/:id', auth, admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Product not found');
  try {
    const p = await Product.findByIdAndUpdate(req.params.id, { $set: cleanProduct(req.body, { partial: true }) }, { new: true, runValidators: true });
    p ? res.json(p) : fail(res, 404, 'Product not found');
  } catch (e) { fail(res, 400, e.message); }
});
app.delete('/api/products/:id', auth, admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Product not found');
  await Product.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

// ---- Image upload (Cloudinary signed upload) ----
app.get('/api/upload-signature', auth, admin, (req, res) => {
  const timestamp = Math.round(Date.now() / 1000);
  const params = { allowed_formats: 'jpg,png,webp', folder: 'threadly', timestamp };
  const text = Object.entries(params).map(([k, v]) => `${k}=${v}`).join('&');
  const signature = crypto.createHash('sha1').update(text + process.env.CLOUDINARY_API_SECRET).digest('hex');
  res.json({ ...params, signature, api_key: process.env.CLOUDINARY_API_KEY, cloud: process.env.CLOUDINARY_CLOUD_NAME });
});

// ---- AI chatbot ----
app.post('/api/ai/chat', chat);

shop(app, { auth, admin, fail });
aiTools(app, { auth, admin, fail });
reviews(app, { auth, admin, fail });
adminTools(app, { auth, admin, fail });
marketing(app, { auth, admin, fail });
blog(app, { auth, admin, fail });
returns(app, { auth, admin, fail });
accounts(app, { auth, fail });

// Any unexpected error becomes a clean JSON message (never a stack trace)
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  fail(res, err.status || 500, err.status && err.status < 500 ? err.message : 'Something went wrong. Please try again.');
});

export default app; // the tests import the app without starting the server

if (process.env.NODE_ENV !== 'test') {
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(process.env.PORT || 5000, () => console.log('API running'));
}
