import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { User, Product, Order, Coupon, Sale } from './models.js';
const announce = (order, stage = 'confirmed') => { notify(order, stage); notifyAdmin(order); }; // customer message + owner alert
import { notify, notifyAdmin, notifyText } from './notify.js';
import { activeSales, priceFor } from './pricing.js';
import { CITIES, FREE_FROM, shipping } from './delivery.js';
import { rewardReferral } from './accounts.js';

const changeStock = (i, by) => Product.updateOne(
  { _id: i.product, variants: { $elemMatch: { size: i.size, color: i.color, ...(by < 0 && { stock: { $gte: -by } }) } } },
  { $inc: { 'variants.$.stock': by } });
const restock = async (o) => {
  for (const i of o.items) await changeStock(i, i.qty);
  if (o.coupon) await Coupon.updateOne({ code: o.coupon, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }); // a cancelled order gives its coupon use back
  if (o.pointsUsed) await User.updateOne({ _id: o.user }, { $inc: { points: o.pointsUsed } });
};
const PHONE = /^(\+92|0)3\d{9}$/;
const wallet = () => ({ jazzcash: process.env.JAZZCASH_NUMBER, easypaisa: process.env.EASYPAISA_NUMBER, bank: process.env.BANK_DETAILS });
// Card payments: real Stripe Checkout when STRIPE_SECRET_KEY is set, otherwise a built-in TEST card form
// (no real money, nothing is charged). Set CARD_DEMO=off to hide cards when Stripe is not configured.
export const cardMode = () => process.env.STRIPE_SECRET_KEY ? 'stripe' : process.env.CARD_DEMO === 'off' ? null : 'demo';
const methods = () => ['cod', ...(cardMode() ? ['card'] : []),
  ...(Object.values(wallet()).some(Boolean) ? ['wallet'] : [])];
const HOLD_MINUTES = 60; // an unpaid card order keeps its stock for this long

// ---- test-card checks (the card number is checked here and never stored) ----
const luhn = (n) => { let sum = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; } return sum % 10 === 0; };
const brandOf = (n) => /^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : /^(6011|65)/.test(n) ? 'Discover' : /^(5019|6[0-9])/.test(n) ? 'UnionPay' : 'Card';
export function checkCard(c) {
  const number = String(c.number || '').replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(number) || !luhn(number)) throw new Error('Card number is not valid');
  const m = String(c.expiry || '').match(/^(\d{2})\s*\/\s*(\d{2})$/);
  if (!m || +m[1] < 1 || +m[1] > 12) throw new Error('Enter expiry as MM/YY');
  const end = new Date(2000 + +m[2], +m[1], 1); // first day after the expiry month
  if (end <= new Date()) throw new Error('This card has expired');
  if (!/^\d{3,4}$/.test(String(c.cvc || ''))) throw new Error('Enter the 3 or 4 digit security code');
  if (String(c.holder || '').trim().length < 2) throw new Error('Enter the name on the card');
  if (number === '4000000000000002') throw new Error('Your card was declined (test card). Try 4242 4242 4242 4242.');
  return { brand: brandOf(number), last4: number.slice(-4) };
}
const cardTries = new Map(); // simple guard against guessing: 8 tries per user per 10 minutes
const tooMany = (id) => { const now = Date.now(), t = (cardTries.get(id) || []).filter((x) => now - x < 600000); t.push(now); cardTries.set(id, t); return t.length > 8; };

// All prices are calculated here: flash sale, coupon, points, then delivery
async function price(userId, { items, coupon, usePoints, city }) {
  if (!Array.isArray(items) || !items.length) throw new Error('Cart is empty');
  const ship = shipping(city);
  if (!ship) throw new Error('Choose your city');
  const sales = await activeSales();
  const lines = [];
  for (const i of items) {
    if (!Number.isInteger(i.qty) || i.qty < 1) throw new Error('Invalid quantity');
    const p = mongoose.isValidObjectId(i.product) && await Product.findById(i.product);
    if (!p) throw new Error('Product not found');
    lines.push({ product: p._id, name: p.name, price: priceFor(p, sales).nowPrice, // same rule as the price shown on the page
      size: String(i.size), color: String(i.color), qty: i.qty });
  }
  const subtotal = lines.reduce((t, i) => t + i.price * i.qty, 0);
  let goods = subtotal, used = null;
  if (coupon) {
    const c = await Coupon.findOne({ code: String(coupon).trim().toUpperCase(), expiresAt: { $gte: new Date() } });
    if (!c) throw new Error('Coupon is invalid or expired');
    if (c.firstOrderOnly && await Order.exists({ user: userId })) throw new Error('Coupon is for first orders only');
    if (c.maxUses && (c.usedCount || 0) >= c.maxUses) throw new Error('This coupon has been fully used');
    if (c.perUser && await Order.countDocuments({ user: userId, coupon: c.code, status: { $ne: 'Cancelled' } }) >= c.perUser)
      throw new Error(c.perUser === 1 ? 'You have already used this coupon' : `You can use this coupon only ${c.perUser} times`);
    used = c;
    goods = Math.round(goods * (1 - c.percent / 100));
  }
  const fee = goods >= FREE_FROM ? 0 : ship.fee;
  const user = await User.findById(userId);
  const pointsUsed = usePoints ? Math.min(user.points || 0, goods) : 0;
  return { lines, subtotal, discount: subtotal - goods + pointsUsed, pointsUsed, fee, days: ship.days, couponCode: used?.code, couponId: used?._id,
    total: goods - pointsUsed + fee, points: user.points || 0 };
}

const firstClient = () => String(process.env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim();

async function stripeSession(order) {
  const user = await User.findById(order.user).select('email');
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
    body: new URLSearchParams({
      mode: 'payment', client_reference_id: String(order._id), 'payment_method_types[0]': 'card',
      ...(user?.email && { customer_email: user.email }), 'metadata[order]': String(order._id),
      success_url: `${firstClient()}/orders?order=${order._id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${firstClient()}/orders?cancelled=${order._id}`,
      expires_at: String(Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60), 'payment_intent_data[description]': `Threadly order ${String(order._id).slice(-6)}`,
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'pkr',
      'line_items[0][price_data][unit_amount]': String(order.total * 100),
      'line_items[0][price_data][product_data][name]': `Threadly order ${String(order._id).slice(-6)}`,
    }),
  });
  const s = await r.json();
  if (!r.ok) throw new Error('Card payment is not available: ' + (s.error?.message || 'error'));
  return s.url;
}

// Marks a card order as paid exactly once, then sends the confirmation.
// If the customer paid at Stripe after the order was already cancelled, it is flagged for a refund instead.
async function markPaid(id, extra = {}) {
  const r = await Order.findOneAndUpdate({ _id: id, paymentStatus: { $ne: 'Paid' }, status: { $ne: 'Cancelled' } },
    { paymentStatus: 'Paid', paidAt: new Date(), ...extra }, { new: true });
  if (r) { announce(r); return true; }
  await Order.updateOne({ _id: id, status: 'Cancelled', paymentStatus: 'Unpaid' }, { paymentStatus: 'Refund due', ...extra });
  return false;
}

// Stripe tells us about payments directly (even if the customer closes the tab after paying).
// server.js mounts this BEFORE express.json(), because Stripe's signature needs the raw body.
export async function stripeWebhook(req, res) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return res.status(400).send('Webhook is not configured');
  try {
    const raw = req.body; // Buffer
    const h = String(req.headers['stripe-signature'] || '').split(',').map((x) => x.split('='));
    const t = h.find(([k]) => k === 't')?.[1];
    const sigs = h.filter(([k]) => k === 'v1').map(([, v]) => v);
    const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw.toString('utf8')}`).digest('hex');
    const good = sigs.some((v) => v?.length === expected.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(expected)));
    if (!t || !good || Math.abs(Date.now() / 1000 - Number(t)) > 300) return res.status(400).send('Bad signature');
    const event = JSON.parse(raw.toString('utf8'));
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      const s = event.data.object;
      const order = mongoose.isValidObjectId(s.client_reference_id) && await Order.findById(s.client_reference_id);
      if (order && s.payment_status === 'paid' && s.currency === 'pkr' && s.amount_total === order.total * 100)
        await markPaid(order._id, { txnId: String(s.payment_intent || '').slice(0, 40), cardBrand: 'Card' });
    }
    res.json({ received: true });
  } catch (e) { console.error('Stripe webhook:', e.message); res.status(400).send('Webhook error'); }
}

export function shop(app, { auth, admin, fail }) {

  // Unpaid card orders hold stock only for HOLD_MINUTES, then they are cancelled and the stock goes back on sale
  setInterval(async () => {
    try {
      const old = await Order.find({ paymentMethod: 'card', paymentStatus: 'Unpaid', status: 'Pending', createdAt: { $lt: new Date(Date.now() - HOLD_MINUTES * 60000) } }).limit(50);
      for (const o of old) {
        const done = await Order.findOneAndUpdate({ _id: o._id, status: 'Pending', paymentStatus: 'Unpaid' }, { status: 'Cancelled' });
        if (done) await restock(done);
      }
    } catch (e) { console.error('Unpaid order cleanup:', e.message); }
  }, 10 * 60000).unref();

  app.get('/api/config', (req, res) => res.json({ cities: CITIES, freeFrom: FREE_FROM, methods: methods(), wallet: wallet(), cardMode: cardMode(), holdMinutes: HOLD_MINUTES }));

  app.post('/api/orders/quote', auth, async (req, res) => {
    try { res.json(await price(req.user.id, req.body)); } catch (e) { fail(res, 400, e.message); }
  });

  app.post('/api/orders', auth, async (req, res) => {
    const { name, address, city, paymentMethod = 'cod', txnId } = req.body;
    const phone = String(req.body.phone || '').replace(/[\s-]/g, '');
    if (!name || !address) return fail(res, 400, 'Name and address required');
    if (!PHONE.test(phone)) return fail(res, 400, 'Enter a valid mobile number, e.g. 03001234567');
    if (!methods().includes(paymentMethod)) return fail(res, 400, 'Payment method not available');
    if (paymentMethod === 'wallet' && String(txnId || '').trim().length < 6) return fail(res, 400, 'Enter your transaction ID');
    const taken = [];
    let spent = 0, order, checkoutUrl, claimed;
    try {
      const q = await price(req.user.id, req.body);
      for (const line of q.lines) {
        const r = await changeStock(line, -line.qty);
        if (!r.modifiedCount) throw new Error(`${line.name} is out of stock`);
        taken.push(line);
      }
      if (q.pointsUsed) {
        const r = await User.updateOne({ _id: req.user.id, points: { $gte: q.pointsUsed } }, { $inc: { points: -q.pointsUsed } });
        if (!r.modifiedCount) throw new Error('Not enough points');
        spent = q.pointsUsed;
      }
      if (q.couponId) { // take one use of the coupon; two people cannot both take the last one
        const r = await Coupon.updateOne({ _id: q.couponId, $or: [{ maxUses: { $exists: false } }, { maxUses: null }, { $expr: { $lt: ['$usedCount', '$maxUses'] } }] }, { $inc: { usedCount: 1 } });
        if (!r.modifiedCount) throw new Error('This coupon has been fully used');
        claimed = q.couponId;
      }
      const free = q.total === 0;
      order = await Order.create({ user: req.user.id, items: taken, total: q.total, discount: q.discount, coupon: q.couponCode,
        pointsUsed: q.pointsUsed, deliveryFee: q.fee, name, address, city, phone,
        paymentMethod: free ? 'points' : paymentMethod,
        paymentStatus: free ? 'Paid' : paymentMethod === 'wallet' ? 'Pending verification' : 'Unpaid',
        txnId: paymentMethod === 'wallet' ? String(txnId).trim().slice(0, 40) : undefined });
      if (paymentMethod === 'card' && !free && cardMode() === 'stripe') checkoutUrl = await stripeSession(order);
    } catch (e) {
      if (order) await Order.deleteOne({ _id: order._id });
      for (const i of taken) await changeStock(i, i.qty);
      if (spent) await User.updateOne({ _id: req.user.id }, { $inc: { points: spent } });
      if (claimed) await Coupon.updateOne({ _id: claimed }, { $inc: { usedCount: -1 } });
      return fail(res, 400, e.message);
    }
    const needsCard = paymentMethod === 'card' && order.total > 0 && cardMode() === 'demo';
    if (!checkoutUrl && !needsCard) announce(order); // card orders are announced after payment
    res.status(201).json({ ...order.toObject(), checkoutUrl, needsCard });
  });

  // Pay (or retry paying) for an unpaid card order from My Orders
  app.post('/api/orders/:id/pay', auth, async (req, res) => {
    const id = req.params.id;
    const order = mongoose.isValidObjectId(id) && await Order.findOne({ _id: id, user: req.user.id, paymentMethod: 'card', status: 'Pending', paymentStatus: 'Unpaid' });
    if (!order) return fail(res, 400, 'This order cannot be paid online');
    try { res.json(cardMode() === 'stripe' ? { checkoutUrl: await stripeSession(order) } : { demo: true }); }
    catch (e) { fail(res, 400, e.message); }
  });

  // Built-in TEST card payment (used only when Stripe is not configured). No card data is saved.
  app.post('/api/orders/:id/pay-card', auth, async (req, res) => {
    if (cardMode() !== 'demo') return fail(res, 400, 'Test card payment is off');
    if (tooMany(req.user.id)) return fail(res, 429, 'Too many attempts. Please wait a few minutes.');
    const id = req.params.id;
    const order = mongoose.isValidObjectId(id) && await Order.findOne({ _id: id, user: req.user.id, paymentMethod: 'card', status: 'Pending', paymentStatus: 'Unpaid' });
    if (!order) return fail(res, 400, 'This order is already paid or cannot be paid');
    try {
      const card = checkCard(req.body || {});
      await markPaid(order._id, { cardBrand: card.brand, cardLast4: card.last4, txnId: 'TEST-' + crypto.randomBytes(4).toString('hex').toUpperCase() });
      res.json({ paid: true, total: order.total, brand: card.brand, last4: card.last4 });
    } catch (e) { fail(res, 400, e.message); }
  });

  // Card payment is checked with Stripe from the server, never trusted from the browser
  app.get('/api/stripe/confirm', auth, async (req, res) => {
    const id = String(req.query.order);
    const order = mongoose.isValidObjectId(id) && await Order.findOne({ _id: id, user: req.user.id, paymentMethod: 'card' });
    if (!order) return fail(res, 404, 'Order not found');
    if (order.paymentStatus === 'Paid') return res.json({ paid: true, total: order.total });
    if (cardMode() !== 'stripe') return fail(res, 400, 'Stripe is not set up');
    const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(String(req.query.session_id))}`,
      { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } });
    const s = await r.json();
    const paid = r.ok && s.payment_status === 'paid' && s.client_reference_id === id
      && s.currency === 'pkr' && s.amount_total === order.total * 100;
    if (paid) await markPaid(id, { txnId: String(s.payment_intent || '').slice(0, 40), cardBrand: 'Card' });
    res.json({ paid, total: order.total });
  });

  // Lists come in pages: ?limit=50&skip=0 (default 100 for a customer, 50 for admin; at most 200 at once)
  const paging = (req, dflt) => ({ limit: Math.min(Math.max(parseInt(req.query.limit) || dflt, 1), 200), skip: Math.max(parseInt(req.query.skip) || 0, 0) });
  app.get('/api/orders/mine', auth, async (req, res) => {
    const { limit, skip } = paging(req, 100);
    res.json(await Order.find({ user: req.user.id }).sort({ createdAt: -1 }).skip(skip).limit(limit));
  });

  // One order (for the receipt page): the customer sees their own, the admin sees any
  app.get('/api/orders/:id', auth, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Order not found');
    const o = await Order.findOne({ _id: req.params.id, ...(req.user.role === 'admin' ? {} : { user: req.user.id }) }).lean();
    if (!o) return fail(res, 404, 'Order not found');
    const u = await User.findById(o.user).select('name email').lean();
    res.json({ ...o, customer: u ? { name: u.name, email: u.email } : null });
  });

  app.post('/api/orders/:id/cancel', auth, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Order not found');
    const o = await Order.findOneAndUpdate({ _id: req.params.id, user: req.user.id, status: 'Pending' }, { status: 'Cancelled' });
    if (!o) return fail(res, 400, 'Only pending orders can be cancelled');
    await restock(o);
    if (o.paymentStatus === 'Paid') await Order.updateOne({ _id: o._id }, { paymentStatus: 'Refund due' });
    res.json({ ok: true });
  });

  app.get('/api/orders', auth, admin, async (req, res) => {
    const { limit, skip } = paging(req, 50);
    const filter = ['Pending', 'Shipped', 'Delivered', 'Cancelled'].includes(req.query.status) ? { status: req.query.status } : {};
    res.json(await Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit));
  });
  app.patch('/api/orders/:id', auth, admin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Order not found');
    const before = await Order.findById(req.params.id);
    if (!before) return fail(res, 404, 'Order not found');
    const set = {};
    for (const k of ['status', 'courier', 'trackingNumber', 'paymentStatus'])
      if (req.body[k] !== undefined) set[k] = String(req.body[k]).slice(0, 60);
    if (set.status === 'Cancelled' && ['Cancelled', 'Delivered'].includes(before.status)) return fail(res, 400, 'This order cannot be cancelled');
    if (before.status === 'Cancelled' && set.status && set.status !== 'Cancelled') return fail(res, 400, 'Cancelled orders cannot be reopened');
    if (set.status === 'Delivered' && before.paymentMethod === 'cod') set.paymentStatus = 'Paid';
    if (set.status === 'Delivered' && before.status !== 'Delivered') set.deliveredAt = new Date(); // starts the return window
    let order;
    try { order = await Order.findByIdAndUpdate(before._id, { $set: set }, { new: true, runValidators: true }); }
    catch (e) { return fail(res, 400, e.message); }
    if (before.status !== order.status) {
      if (order.status === 'Cancelled') {
        await restock(order);
        if (order.paymentStatus === 'Paid') await Order.updateOne({ _id: order._id }, { paymentStatus: 'Refund due' });
      }
      if (order.status === 'Delivered') { // 1 point per PKR 100, only once
        const first = await Order.updateOne({ _id: order._id, pointsAwarded: { $ne: true } }, { pointsAwarded: true });
        if (first.modifiedCount) await User.updateOne({ _id: order.user }, { $inc: { points: Math.floor(order.total / 100) } });
        await rewardReferral(order.user).catch((e) => console.error('Referral:', e.message)); // needs a verified email and a big enough order
      }
      if (order.status !== 'Pending') notify(order, order.status.toLowerCase());
    } else if (set.paymentStatus === 'Paid' && before.paymentStatus !== 'Paid' && order.status !== 'Cancelled' && order.paymentMethod !== 'cod') {
      await Order.updateOne({ _id: order._id }, { paidAt: new Date() }); // admin checked a wallet transfer
      notify(order, 'paid');
    }
    res.json(order);
  });

  // Refund: through Stripe when the order was paid with the real Stripe checkout, otherwise it is only marked (you send the money yourself)
  app.post('/api/orders/:id/refund', auth, admin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Order not found');
    const o = await Order.findById(req.params.id);
    if (!o) return fail(res, 404, 'Order not found');
    if (!['Paid', 'Refund due'].includes(o.paymentStatus)) return fail(res, 400, 'Only paid orders can be refunded');
    let via = 'manual';
    if (/^pi_/.test(o.txnId || '') && process.env.STRIPE_SECRET_KEY) {
      const r = await fetch('https://api.stripe.com/v1/refunds', { method: 'POST', headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
        body: new URLSearchParams({ payment_intent: o.txnId }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok && d.error?.code !== 'charge_already_refunded') return fail(res, 400, 'Stripe refused the refund: ' + (d.error?.message || r.status));
      via = 'stripe';
    }
    await Order.updateOne({ _id: o._id }, { paymentStatus: 'Refunded' });
    notifyText(o, `Refund for order ${String(o._id).slice(-6)}`, `your refund of PKR ${o.total} has been ${via === 'stripe' ? 'sent to your card (it can take 5 to 10 working days to show)' : 'approved. We will send it to you using your payment method'}.`);
    res.json({ ok: true, via });
  });

  app.get('/api/sale', async (req, res) => res.json((await activeSales())[0] || null));
  app.post('/api/sales', auth, admin, async (req, res) => {
    try {
      if (!(new Date(req.body.endAt) > new Date(req.body.startAt)) || !req.body.products?.length)
        throw new Error('Choose products and an end time after the start');
      res.status(201).json(await Sale.create(req.body));
    } catch (e) { fail(res, 400, e.message); }
  });
  app.post('/api/coupons', auth, admin, async (req, res) => {
    try {
      const { code, percent, expiresAt, firstOrderOnly, maxUses, perUser } = req.body;
      const whole = (v) => (v === undefined || v === null || v === '' ? undefined : Number(v));
      res.status(201).json(await Coupon.create({ code, percent, expiresAt, firstOrderOnly: Boolean(firstOrderOnly), maxUses: whole(maxUses), perUser: whole(perUser) }));
    } catch (e) { fail(res, 400, e.message); }
  });
}
