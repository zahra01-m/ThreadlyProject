import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { applySales, cardOptions } from './pricing.js';
import jwt from 'jsonwebtoken';
import { User, Order, Product, Review } from './models.js';

const FITS = ['Runs small', 'True to size', 'Runs large'];
const idOk = (id) => mongoose.isValidObjectId(id);

// Reads the login token if there is one (visitors without a login are fine)
function whoIs(req) {
  try { return jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET); } catch { return null; }
}
let ratingCache = { time: 0, data: {} };

export function reviews(app, { auth, admin, fail }) {
  // Reviews of one product (newest first). Visitors see who found them helpful only as a number.
  app.get('/api/products/:id/reviews', async (req, res) => {
    if (!idOk(req.params.id)) return res.json([]);
    const me = whoIs(req)?.id;
    const list = await Review.find({ product: req.params.id }).sort({ createdAt: -1 }).limit(200).lean();
    res.json(list.map((r) => ({
      _id: r._id, name: r.name, rating: r.rating, title: r.title || '', text: r.text || '', photo: r.photo || '', fit: r.fit || '',
      createdAt: r.createdAt, reply: r.reply || '', replyAt: r.replyAt,
      helpfulCount: (r.helpful || []).length, iHelped: Boolean(me && (r.helpful || []).some((h) => String(h) === me)),
      mine: Boolean(me && String(r.user) === me), verified: true, // only customers with a delivered order can review
    })));
  });

  // Average star rating and number of reviews for every product (shown on product cards)
  app.get('/api/ratings', async (req, res) => {
    if (Date.now() - ratingCache.time > 60000) {
      const rows = await Review.aggregate([{ $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
      ratingCache = { time: Date.now(), data: Object.fromEntries(rows.map((r) => [String(r._id), { avg: Math.round(r.avg * 10) / 10, count: r.count }])) };
    }
    res.json(ratingCache.data);
  });

  // A few of the best written reviews for the home page ("What customers say")
  app.get('/api/reviews/featured', async (req, res) => {
    const list = await Review.find({ rating: { $gte: 4 }, text: { $exists: true, $ne: '' } }).sort({ createdAt: -1 }).limit(30).lean();
    const pick = list.filter((r) => String(r.text).length >= 30).slice(0, 6);
    const names = new Map((await Product.find({ _id: { $in: pick.map((r) => r.product) } }).select('name image').lean()).map((p) => [String(p._id), p]));
    res.set('Cache-Control', 'public, max-age=60');
    res.json(pick.map((r) => ({ _id: r._id, name: r.name, rating: r.rating, text: r.text, createdAt: r.createdAt, product: r.product, productName: names.get(String(r.product))?.name, productImage: names.get(String(r.product))?.image })));
  });

  // Can this customer review this product, and have they already?
  app.get('/api/products/:id/review-status', auth, async (req, res) => {
    if (!idOk(req.params.id)) return res.json({ canReview: false });
    const [bought, mine] = await Promise.all([
      Order.exists({ user: req.user.id, 'items.product': req.params.id, status: 'Delivered' }),
      Review.findOne({ product: req.params.id, user: req.user.id }).lean(),
    ]);
    res.json({ canReview: Boolean(bought), review: mine ? { rating: mine.rating, title: mine.title || '', text: mine.text || '', photo: mine.photo || '', fit: mine.fit || '' } : null });
  });

  app.get('/api/reviews/upload-signature', auth, (req, res) => {
    const params = { allowed_formats: 'jpg,png,webp', folder: 'threadly/reviews', timestamp: Math.round(Date.now() / 1000) };
    const text = Object.entries(params).map(([k, v]) => `${k}=${v}`).join('&');
    const signature = crypto.createHash('sha1').update(text + process.env.CLOUDINARY_API_SECRET).digest('hex');
    res.json({ ...params, signature, api_key: process.env.CLOUDINARY_API_KEY, cloud: process.env.CLOUDINARY_CLOUD_NAME });
  });

  // Add or update my review (one review per customer per product)
  app.post('/api/products/:id/reviews', auth, async (req, res) => {
    try {
      if (!idOk(req.params.id)) throw new Error('Product not found');
      const product = String(req.params.id);
      const rating = Number(req.body.rating);
      const photo = String(req.body.photo || '');
      const fit = FITS.includes(req.body.fit) ? req.body.fit : '';
      if (![1, 2, 3, 4, 5].includes(rating)) throw new Error('Choose a rating from 1 to 5');
      if (photo && !photo.startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/`)) throw new Error('Invalid photo');
      if (!await Order.exists({ user: req.user.id, 'items.product': product, status: 'Delivered' }))
        throw new Error('You can review after your order is delivered');
      const user = await User.findById(req.user.id);
      const set = { name: String(user.name || 'Customer').slice(0, 40), rating, fit,
        title: String(req.body.title || '').trim().slice(0, 80), text: String(req.body.text || '').trim().slice(0, 500) };
      if (req.body.photo !== undefined) set.photo = photo; // sending nothing keeps the old photo
      await Review.findOneAndUpdate({ product, user: user._id }, { $set: set }, { upsert: true });
      ratingCache.time = 0;
      res.status(201).json({ ok: true });
    } catch (e) { fail(res, 400, e.message); }
  });

  app.delete('/api/products/:id/reviews/mine', auth, async (req, res) => {
    if (!idOk(req.params.id)) return fail(res, 404, 'Product not found');
    await Review.deleteOne({ product: req.params.id, user: req.user.id });
    ratingCache.time = 0;
    res.json({ ok: true });
  });

  // "Helpful" vote: tap again to take it back
  app.post('/api/reviews/:id/helpful', auth, async (req, res) => {
    if (!idOk(req.params.id)) return fail(res, 404, 'Review not found');
    const r = await Review.findById(req.params.id);
    if (!r) return fail(res, 404, 'Review not found');
    if (String(r.user) === req.user.id) return fail(res, 400, 'You cannot vote on your own review');
    const has = r.helpful.some((h) => String(h) === req.user.id);
    await Review.updateOne({ _id: r._id }, has ? { $pull: { helpful: req.user.id } } : { $addToSet: { helpful: req.user.id } });
    res.json({ helped: !has, count: r.helpful.length + (has ? -1 : 1) });
  });

  // Admin: list, answer and delete reviews
  app.get('/api/reviews', auth, admin, async (req, res) => {
    const list = await Review.find().sort({ createdAt: -1 }).limit(500).lean();
    const names = Object.fromEntries((await Product.find({ _id: { $in: list.map((r) => r.product) } }).select('name').lean()).map((p) => [String(p._id), p.name]));
    res.json(list.map((r) => ({ ...r, helpful: undefined, helpfulCount: (r.helpful || []).length, productName: names[String(r.product)] || '' })));
  });
  app.patch('/api/reviews/:id/reply', auth, admin, async (req, res) => {
    if (!idOk(req.params.id)) return fail(res, 404, 'Review not found');
    const reply = String(req.body.reply || '').trim().slice(0, 400);
    await Review.updateOne({ _id: req.params.id }, reply ? { reply, replyAt: new Date() } : { $unset: { reply: 1, replyAt: 1 } });
    res.json({ ok: true });
  });
  app.delete('/api/reviews/:id', auth, admin, async (req, res) => {
    if (idOk(req.params.id)) await Review.findByIdAndDelete(req.params.id);
    ratingCache.time = 0;
    res.json({ ok: true });
  });

  app.get('/api/wishlist', auth, async (req, res) => {
    const user = await User.findById(req.user.id);
    res.json((await applySales(await Product.find({ _id: { $in: user.wishlist } }))).map(cardOptions));
  });
  app.post('/api/wishlist/:id', auth, async (req, res) => {
    const id = String(req.params.id);
    const has = await User.exists({ _id: req.user.id, wishlist: id });
    await User.updateOne({ _id: req.user.id }, has ? { $pull: { wishlist: id } } : { $addToSet: { wishlist: id } });
    res.json({ saved: !has });
  });
}
