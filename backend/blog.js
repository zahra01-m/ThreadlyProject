import mongoose from 'mongoose';
import { Post } from './models.js';

const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post';

export function blog(app, { auth, admin, fail }) {
  app.get('/api/posts', async (req, res) =>
    res.json(await Post.find({ published: true }).sort({ createdAt: -1 }).select('title slug excerpt image createdAt updatedAt')));
  app.get('/api/posts/:slug', async (req, res) => {
    const p = await Post.findOne({ slug: String(req.params.slug), published: true });
    p ? res.json(p) : fail(res, 404, 'Post not found');
  });
  app.get('/api/admin/posts', auth, admin, async (req, res) =>
    res.json(await Post.find().sort({ createdAt: -1 }).select('title slug published createdAt')));
  app.post('/api/posts', auth, admin, async (req, res) => {
    const { title, excerpt, body } = req.body;
    if (!title || !excerpt || !body) return fail(res, 400, 'Title, summary and text are required');
    const base = slugify(title);
    let slug = base;
    while (await Post.exists({ slug })) slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    res.status(201).json(await Post.create({ title: String(title).slice(0, 120), slug, excerpt: String(excerpt).slice(0, 200), body }));
  });
  app.delete('/api/posts/:id', auth, admin, async (req, res) => {
    if (mongoose.isValidObjectId(req.params.id)) await Post.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  });
}
