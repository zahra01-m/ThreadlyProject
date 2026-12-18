import mongoose from 'mongoose';
import { Post } from './models.js';

const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post';
const readMins = (body) => Math.max(1, Math.round(String(body || '').split(/\s+/).length / 200));
const okImage = (v) => { const s = String(v || '').trim().slice(0, 500); return /^(https:\/\/|\/)/.test(s) ? s : ''; }; // https link or a file in /public

export function blog(app, { auth, admin, fail }) {
  app.get('/api/posts', async (req, res) => {
    const list = await Post.find({ published: true }).sort({ createdAt: -1 }).select('title slug excerpt image body createdAt updatedAt').lean();
    res.set('Cache-Control', 'public, max-age=30');
    res.json(list.map(({ body, ...p }) => ({ ...p, readMins: readMins(body) })));
  });
  app.get('/api/posts/:slug', async (req, res) => {
    const p = await Post.findOne({ slug: String(req.params.slug), published: true }).lean();
    p ? res.json({ ...p, readMins: readMins(p.body) }) : fail(res, 404, 'Post not found');
  });
  app.get('/api/admin/posts', auth, admin, async (req, res) =>
    res.json(await Post.find().sort({ createdAt: -1 }).select('title slug image published createdAt')));
  app.post('/api/posts', auth, admin, async (req, res) => {
    const { title, excerpt, body } = req.body;
    if (!title || !excerpt || !body) return fail(res, 400, 'Title, summary and text are required');
    const base = slugify(title);
    let slug = base;
    while (await Post.exists({ slug })) slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    res.status(201).json(await Post.create({ title: String(title).slice(0, 120), slug, excerpt: String(excerpt).slice(0, 200), body, image: okImage(req.body.image) }));
  });
  // Change the cover picture (or the text) of an existing post
  app.patch('/api/posts/:id', auth, admin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Post not found');
    const set = {};
    if (req.body.image !== undefined) set.image = okImage(req.body.image);
    if (req.body.title) set.title = String(req.body.title).slice(0, 120);
    if (req.body.excerpt) set.excerpt = String(req.body.excerpt).slice(0, 200);
    if (req.body.body) set.body = String(req.body.body);
    const p = await Post.findByIdAndUpdate(req.params.id, { $set: set }, { new: true });
    p ? res.json(p) : fail(res, 404, 'Post not found');
  });
  app.delete('/api/posts/:id', auth, admin, async (req, res) => {
    if (mongoose.isValidObjectId(req.params.id)) await Post.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  });
}
