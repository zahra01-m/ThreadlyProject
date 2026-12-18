import mongoose from 'mongoose';
import { User, Product, Order, Coupon, Sale, Banner } from './models.js';
import { segmentOf } from './segments.js';

const day = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }); // YYYY-MM-DD
const ok = (id) => mongoose.isValidObjectId(id);

export function adminTools(app, { auth, admin, fail }) {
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
