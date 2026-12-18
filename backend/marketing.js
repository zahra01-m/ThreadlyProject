import mongoose from 'mongoose';
import { User, Order, Subscriber, Campaign, Cart } from './models.js';
import { members } from './segments.js';
import { sendEmail, page, token, API_URL } from './mail.js';

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const hits = new Map();
const SEGMENTS = ['prospect', 'new', 'repeat', 'inactive', 'newsletter'];

async function results(c) {
  const ids = c.recipients.filter((r) => r.user).map((r) => r.user);
  const orders = await Order.find({ user: { $in: ids }, status: { $ne: 'Cancelled' },
    createdAt: { $gte: c.sentAt, $lte: new Date(c.sentAt.getTime() + 7 * 864e5) } }).select('user').lean();
  const bought = new Set(orders.map((o) => String(o.user)));
  const out = {};
  for (const v of ['A', 'B']) {
    const rs = c.recipients.filter((r) => r.variant === v);
    if (rs.length) out[v] = { sent: rs.filter((r) => r.sent).length, opened: rs.filter((r) => r.opened).length,
      bought: rs.filter((r) => r.user && bought.has(String(r.user))).length };
  }
  return out;
}

async function sendAbandoned(minutes) {
  const carts = await Cart.find({ 'items.0': { $exists: true }, reminderSentAt: null, updatedAt: { $lte: new Date(Date.now() - minutes * 60000) } });
  let sent = 0;
  for (const cart of carts) {
    try {
      const user = await User.findById(cart.user);
      if (!user || user.unsubscribed) continue;
      const list = cart.items.map((i) => `- ${i.name} (${i.size}) x${i.qty}`).join('\n');
      await sendEmail(user.email, 'You left something in your cart',
        page(`Hi {name},\n\nYour cart is waiting:\n${list}\n\nFinish your order: ${process.env.CLIENT_URL}/cart`, user.name, { type: 'user', id: user._id }));
      await Cart.updateOne({ _id: cart._id }, { reminderSentAt: new Date() });
      sent++;
    } catch (e) { console.error(e.message); }
  }
  return sent;
}

export function marketing(app, { auth, admin, fail }) {
  if (process.env.AUTO_ABANDONED === 'on') setInterval(() => sendAbandoned(1440).catch(console.error), 3600e3);

  app.post('/api/subscribe', async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const recent = (hits.get(req.ip) || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= 5) return fail(res, 429, 'Please wait a minute');
    hits.set(req.ip, [...recent, Date.now()]);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) return fail(res, 400, 'Enter a valid email');
    await Subscriber.updateOne({ email }, { $set: { unsubscribed: false } }, { upsert: true });
    res.json({ ok: true });
  });

  app.get('/api/unsubscribe', async (req, res) => {
    const { type, id, t } = req.query;
    if (t !== token(id) || !mongoose.isValidObjectId(id)) return res.status(400).send('Invalid link');
    await (type === 'sub' ? Subscriber : User).updateOne({ _id: id }, { unsubscribed: true });
    res.send('You have been unsubscribed from Threadly emails.');
  });

  app.get('/api/track/:cid/:rid', async (req, res) => {
    if (mongoose.isValidObjectId(req.params.cid) && mongoose.isValidObjectId(req.params.rid))
      await Campaign.updateOne({ _id: req.params.cid, 'recipients._id': req.params.rid }, { $set: { 'recipients.$.opened': true } });
    res.set({ 'Content-Type': 'image/gif', 'Cache-Control': 'no-store' }).send(GIF);
  });

  app.post('/api/cart', auth, async (req, res) => {
    const items = (Array.isArray(req.body.items) ? req.body.items : []).slice(0, 50).map((i) => ({
      product: i.product, name: String(i.name).slice(0, 100), size: String(i.size), color: String(i.color), qty: Number(i.qty) || 1, price: Number(i.price) || 0 }));
    if (!items.length) await Cart.deleteOne({ user: req.user.id });
    else await Cart.findOneAndUpdate({ user: req.user.id }, { items, reminderSentAt: null }, { upsert: true });
    res.json({ ok: true });
  });

  app.get('/api/admin/segments', auth, admin, async (req, res) => {
    const out = {};
    for (const s of SEGMENTS) out[s] = (await members(s)).length;
    res.json(out);
  });

  app.post('/api/admin/campaigns', auth, admin, async (req, res) => {
    const { name, segment, subject, subjectB, body } = req.body;
    if (!SEGMENTS.includes(segment) || !name || !subject || !body) return fail(res, 400, 'Fill in name, segment, subject and message');
    const list = (await members(segment)).slice(0, 100); // 100 per campaign keeps within free email limits
    if (!list.length) return fail(res, 400, 'No people in this segment');
    const c = await Campaign.create({ name, segment, subject, subjectB, body, sentAt: new Date(),
      recipients: list.map((m, n) => ({ user: m.user, ref: m._id, kind: m.type, email: m.email, name: m.name, variant: subjectB && n % 2 ? 'B' : 'A' })) });
    res.status(201).json({ id: c._id, recipients: list.length });
    (async () => { // sending continues in the background
      for (const r of c.recipients) {
        try {
          const pixel = `${API_URL()}/api/track/${c._id}/${r._id}`;
          await sendEmail(r.email, r.variant === 'B' ? subjectB : subject, page(body, r.name, { type: r.kind, id: r.ref }, pixel));
          await Campaign.updateOne({ _id: c._id, 'recipients._id': r._id }, { $set: { 'recipients.$.sent': true } });
        } catch (e) { console.error(e.message); }
      }
    })();
  });

  app.get('/api/admin/campaigns', auth, admin, async (req, res) => {
    const list = await Campaign.find().sort({ sentAt: -1 }).limit(20);
    res.json(await Promise.all(list.map(async (c) => ({ _id: c._id, name: c.name, segment: c.segment, sentAt: c.sentAt,
      subject: c.subject, subjectB: c.subjectB, results: await results(c) }))));
  });

  app.get('/api/admin/abandoned', auth, admin, async (req, res) => res.json({ count: await Cart.countDocuments({
    'items.0': { $exists: true }, reminderSentAt: null, updatedAt: { $lte: new Date(Date.now() - (Number(req.query.minutes) || 1440) * 60000) } }) }));
  app.post('/api/admin/abandoned/send', auth, admin, async (req, res) =>
    res.json({ sent: await sendAbandoned(Math.max(1, Number(req.body.minutes) || 1440)) }));
}
