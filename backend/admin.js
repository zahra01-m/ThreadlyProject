import mongoose from 'mongoose';
import { User, Product, Order, Coupon, Sale, Banner, MailLog } from './models.js';
import { loadSample, clearSample, sampleStatus } from './sample.js';
import { mailStatus, sendEmail, layout, button, clientUrl, esc } from './mail.js';
import { cardMode } from './shop.js';
import { segmentOf } from './segments.js';

const day = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }); // YYYY-MM-DD
const ok = (id) => mongoose.isValidObjectId(id);

export function adminTools(app, { auth, admin, fail }) {
  // ---- Sample data (demo customers, orders, reviews...) ----
  const sampleOff = (res) => process.env.ALLOW_SAMPLE === 'off' && fail(res, 403, 'Sample data is switched off (ALLOW_SAMPLE=off)');
  app.get('/api/admin/sample', auth, admin, async (req, res) => res.json({ ...(await sampleStatus()), enabled: process.env.ALLOW_SAMPLE !== 'off' }));
  app.post('/api/admin/sample', auth, admin, async (req, res) => {
    if (sampleOff(res)) return;
    try { res.status(201).json(await loadSample({ adminId: req.user.id, reset: Boolean(req.body?.reset) })); }
    catch (e) { console.error('Sample data:', e); fail(res, 400, e.message); }
  });
  app.delete('/api/admin/sample', auth, admin, async (req, res) => res.json({ removed: await clearSample(), ...(await sampleStatus()) }));

  // ---- System check: is email / card payment / AI / images set up, and why did a message fail? ----
  app.get('/api/admin/health', auth, admin, async (req, res) => {
    const since = new Date(Date.now() - 864e5);
    const [recent, failed, sent] = await Promise.all([MailLog.find().sort({ at: -1 }).limit(12).lean(),
      MailLog.countDocuments({ ok: false, at: { $gte: since } }), MailLog.countDocuments({ ok: true, at: { $gte: since } })]);
    const mode = cardMode();
    res.json({
      mail: { ...mailStatus(), sent24h: sent, failed24h: failed, recent },
      payments: { cards: mode, stripeWebhook: Boolean(process.env.STRIPE_WEBHOOK_SECRET), jazzcash: Boolean(process.env.JAZZCASH_NUMBER), easypaisa: Boolean(process.env.EASYPAISA_NUMBER), bank: Boolean(process.env.BANK_DETAILS) },
      ai: Boolean(process.env.GEMINI_API_KEY), images: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
      urls: { client: clientUrl(), api: process.env.API_URL || '' },
    });
  });
  app.post('/api/admin/mail-test', auth, admin, async (req, res) => {
    const me = await User.findById(req.user.id).select('email').lean();
    const to = String(req.body?.to || me?.email || '').trim();
    try {
      await sendEmail(to, 'Threadly test email', layout({ title: 'Email is working', body: `<p style="font-size:15px;line-height:1.7">This test message was sent from your Threadly admin panel. Customers will receive order and account emails the same way.</p>${button('Open the shop', clientUrl())}` }), { kind: 'test' });
      res.json({ ok: true, to });
    } catch (e) { res.json({ ok: false, to, error: e.message, hint: e.hint || mailStatus().problems[0] || '' }); }
  });
  app.post('/api/admin/stripe-check', auth, admin, async (req, res) => {
    if (!process.env.STRIPE_SECRET_KEY) return res.json({ ok: false, error: 'STRIPE_SECRET_KEY is empty, so the built-in test card form is used.' });
    try {
      const r = await fetch('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } });
      const d = await r.json().catch(() => ({}));
      res.json(r.ok ? { ok: true, live: d.livemode === true } : { ok: false, error: d.error?.message || `Stripe answered ${r.status}` });
    } catch (e) { res.json({ ok: false, error: 'Could not reach Stripe: ' + e.message }); }
  });

  app.get('/api/admin/stats', auth, admin, async (req, res) => {
    const live = { status: { $ne: 'Cancelled' } };
    const since = new Date(Date.now() - 14 * 864e5);
    const [totals] = await Order.aggregate([{ $match: live }, { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }]);
    const daily = await Order.aggregate([{ $match: { ...live, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Karachi' } }, revenue: { $sum: '$total' } } }]);
    const byStatus = await Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const top = await Order.aggregate([{ $match: live }, { $unwind: '$items' },
      { $group: { _id: '$items.name', qty: { $sum: '$items.qty' }, revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } } } },
      { $sort: { qty: -1 } }, { $limit: 5 }]);
    const buyers = await Order.aggregate([{ $match: live }, { $group: { _id: '$user', n: { $sum: 1 } } }]);
    const low = await Product.aggregate([{ $unwind: '$variants' }, { $match: { 'variants.stock': { $lte: 3 } } },
      { $project: { name: 1, size: '$variants.size', stock: '$variants.stock' } }, { $limit: 15 }]);
    const map = new Map(daily.map((d) => [d._id, d.revenue]));
    const days = Array.from({ length: 14 }, (_, i) => day(Date.now() - (13 - i) * 864e5)).map((d) => ({ label: d, value: map.get(d) || 0 }));
    const revenue = totals?.revenue || 0, orders = totals?.orders || 0;
    res.json({ revenue, orders, average: orders ? Math.round(revenue / orders) : 0,
      customers: await User.countDocuments({ role: 'customer' }), products: await Product.countDocuments(),
      repeatRate: buyers.length ? Math.round(100 * buyers.filter((b) => b.n >= 2).length / buyers.length) : 0,
      days, byStatus: byStatus.map((s) => ({ label: s._id, value: s.count })), top, low });
  });

  app.get('/api/admin/customers', auth, admin, async (req, res) => {
    const rows = await Order.aggregate([{ $match: { status: { $ne: 'Cancelled' } } },
      { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$total' }, first: { $min: '$createdAt' }, last: { $max: '$createdAt' } } }]);
    const map = new Map(rows.map((r) => [String(r._id), r]));
    const users = await User.find({ role: 'customer' }).select('name email points createdAt').sort({ createdAt: -1 }).lean();
    res.json(users.map((u) => { const r = map.get(String(u._id)); return { ...u, orders: r?.orders || 0, spent: r?.spent || 0, last: r?.last, segment: segmentOf(r?.orders || 0, r?.first, r?.last) }; }));
  });

  app.get('/api/banners', async (req, res) => res.json(await Banner.find({ active: true }).sort({ createdAt: -1 })));
  app.get('/api/admin/banners', auth, admin, async (req, res) => res.json(await Banner.find().sort({ createdAt: -1 })));
  app.post('/api/banners', auth, admin, async (req, res) => {
    const { image, title, link } = req.body;
    if (!String(image || '').startsWith('https://')) return fail(res, 400, 'Upload an image first');
    if (link && !/^(\/|https:\/\/)/.test(link)) return fail(res, 400, 'Link must start with / or https://');
    res.status(201).json(await Banner.create({ image, title: String(title || '').slice(0, 80), link }));
  });
  app.patch('/api/banners/:id', auth, admin, async (req, res) => {
    if (!ok(req.params.id)) return fail(res, 404, 'Not found');
    res.json(await Banner.findByIdAndUpdate(req.params.id, { active: !!req.body.active }, { new: true }));
  });
  app.delete('/api/banners/:id', auth, admin, async (req, res) => {
    if (ok(req.params.id)) await Banner.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  });

  app.get('/api/coupons', auth, admin, async (req, res) => res.json(await Coupon.find().sort({ expiresAt: -1 })));
  app.delete('/api/coupons/:id', auth, admin, async (req, res) => {
    if (ok(req.params.id)) await Coupon.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  });
  app.get('/api/sales', auth, admin, async (req, res) => {
    const sales = await Sale.find().sort({ startAt: -1 }).lean();
    const names = new Map((await Product.find({ _id: { $in: sales.flatMap((s) => s.products) } }).select('name').lean()).map((p) => [String(p._id), p.name]));
    res.json(sales.map((s) => ({ ...s, names: s.products.map((id) => names.get(String(id)) || '?') })));
  });
  app.delete('/api/sales/:id', auth, admin, async (req, res) => {
    if (ok(req.params.id)) await Sale.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  });
}
