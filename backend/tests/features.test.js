// Sale prices on the page, receipt endpoint, sample data, email sending + diagnostics, refunds and the Stripe webhook
import { test, before, after } from 'node:test';
import crypto from 'node:crypto';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, makeProduct, placeOrder, deliver, models, mongoose } from './helpers.js';
import { sendEmail, mailStatus } from '../mail.js';

const { Sale, Order, User, Review, MailLog, Product } = models;
let admin, cust;
before(async () => { await connect('features'); admin = await makeAdmin(); cust = await makeUser({ name: 'Ayesha' }); });
after(disconnect);
const realFetch = globalThis.fetch;
const withEnv = async (env, fn) => { const old = {}; for (const k in env) { old[k] = process.env[k]; process.env[k] = env[k]; } try { return await fn(); } finally { Object.assign(process.env, old); } };

test('product list and page show the sale price, the old price and a Quick add choice', async () => {
  await Sale.deleteMany({});
  const p = await makeProduct({ name: 'Sale Suit', price: 4000, comparePrice: 6000 });
  const plain = await makeProduct({ name: 'Plain Suit', price: 3000 });
  const q = async () => (await request(app).get('/api/products?limit=50')).body;
  let list = await q();
  let a = list.find((x) => x.name === 'Sale Suit');
  assert.equal(a.nowPrice, 4000); assert.equal(a.wasPrice, 6000); assert.equal(a.offPercent, 33);       // manual "was" price
  assert.deepEqual(a.options, [{ size: 'M', color: 'Black' }]); assert.equal(a.soldOut, false);          // only in-stock choices
  assert.equal(a.variants, undefined);
  await Sale.create({ products: [p._id], percent: 25, startAt: new Date(Date.now() - 1000), endAt: new Date(Date.now() + 864e5) });
  list = await q(); a = list.find((x) => x.name === 'Sale Suit');
  assert.equal(a.nowPrice, 3000); assert.equal(a.wasPrice, 6000); assert.ok(a.saleEndsAt);               // flash sale on top
  assert.equal(list.find((x) => x.name === 'Plain Suit').wasPrice, null);
  const one = (await request(app).get(`/api/products/${p._id}`)).body;
  assert.equal(one.nowPrice, 3000);
  // the customer is charged the same price that the page shows
  const quote = await request(app).post('/api/orders/quote').set(cust.h).send({ items: [{ product: String(p._id), qty: 1, size: 'M', color: 'Black' }], city: 'Lahore' });
  assert.equal(quote.body.subtotal, 3000);
});

test('admin can save old price, fabric, care and highlights', async () => {
  const p = await makeProduct();
  const r = await request(app).put(`/api/products/${p._id}`).set(admin.h).send({ comparePrice: '3500', fabric: 'Cotton lawn', care: 'Gentle wash', highlights: 'Soft fabric\nEmbroidered neckline\n' });
  assert.equal(r.status, 200);
  assert.equal(r.body.comparePrice, 3500); assert.equal(r.body.fabric, 'Cotton lawn'); assert.deepEqual(r.body.highlights, ['Soft fabric', 'Embroidered neckline']);
  assert.equal((await request(app).put(`/api/products/${p._id}`).set(admin.h).send({ comparePrice: 'abc' })).status, 400);
});

test('receipt: a customer sees only their own order, the admin sees any', async () => {
  const p = await makeProduct();
  const o = await placeOrder(cust, p);
  assert.equal((await request(app).get(`/api/orders/${o._id}`).set(cust.h)).body.customer.name, 'Ayesha');
  assert.equal((await request(app).get(`/api/orders/${o._id}`).set((await makeUser()).h)).status, 404);
  assert.equal((await request(app).get(`/api/orders/${o._id}`).set(admin.h)).status, 200);
  assert.equal((await request(app).get(`/api/orders/${o._id}`)).status, 401);
});

test('sample data: load, once only, customers can log in, products untouched, remove', async () => {
  await Product.deleteMany({});
  for (let i = 0; i < 6; i++) await makeProduct({ name: `Dress ${i}`, categories: [i % 2 ? 'Sale' : 'Kurtis'] });
  assert.equal((await request(app).post('/api/admin/sample').set(cust.h)).status, 403);
  const first = await request(app).post('/api/admin/sample').set(admin.h).send({});
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(first.body.users, 8); assert.ok(first.body.orders >= 30); assert.ok(first.body.reviews >= 8);
  assert.equal((await request(app).post('/api/admin/sample').set(admin.h).send({})).body.already, true);
  const login = await request(app).post('/api/login').send({ email: 'ayesha.sample@example.com', password: 'Sample@123' });
  assert.equal(login.status, 200);
  const mine = await request(app).get('/api/orders/mine').set({ Authorization: `Bearer ${login.body.token}` });
  assert.ok(mine.body.length > 0);
  assert.ok((await request(app).get('/api/reviews/featured')).body.length > 0);
  assert.ok((await request(app).get('/api/admin/stats').set(admin.h)).body.orders >= 30);
  assert.ok((await Order.countDocuments({ user: admin.id, sample: true })) >= 1);                     // the admin also gets demo customer-side orders
  const gone = await request(app).delete('/api/admin/sample').set(admin.h);
  assert.equal(gone.body.loaded, false);
  assert.equal(await User.countDocuments({ sample: true }), 0); assert.equal(await Order.countDocuments({ sample: true }), 0); assert.equal(await Review.countDocuments({ sample: true }), 0);
  assert.equal(await Product.countDocuments(), 6);
  assert.equal(await User.countDocuments({ _id: admin.id }), 1);                                      // real accounts stay
  await withEnv({ ALLOW_SAMPLE: 'off' }, async () => assert.equal((await request(app).post('/api/admin/sample').set(admin.h).send({})).status, 403));
});

test('email: not set up is reported clearly and logged; sample addresses are skipped', async () => {
  await MailLog.deleteMany({});
  await withEnv({ BREVO_API_KEY: '', SMTP_HOST: '', EMAIL_FROM: '' }, async () => {
    assert.equal(mailStatus().provider, 'none');
    await assert.rejects(sendEmail('a@b.com', 'Hi', '<p>x</p>'), /not set up/);
  });
  assert.equal(await MailLog.countDocuments({ ok: false }), 1);
  assert.deepEqual(await sendEmail('x.sample@example.com', 'Hi', '<p>x</p>'), { skipped: true });
});

test('email: Brevo success, and a clear hint when the sender is not verified', async () => {
  await MailLog.deleteMany({});
  const sent = [];
  await withEnv({ BREVO_API_KEY: 'key', EMAIL_FROM: 'shop@threadly.pk' }, async () => {
    globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return { ok: true, status: 201, text: async () => '{}' }; };
    await sendEmail('ayesha@gmail.com', 'Hello', '<p>Hi <b>there</b></p>');
    assert.equal(sent[0].sender.email, 'shop@threadly.pk'); assert.ok(sent[0].textContent.includes('Hi there')); // plain-text copy is added
    globalThis.fetch = async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ code: 'invalid_parameter', message: 'Sender is invalid / not validated' }) });
    await assert.rejects(sendEmail('ayesha@gmail.com', 'Hello', '<p>x</p>'), (e) => /not verified in Brevo/.test(e.hint));
    let calls = 0;
    globalThis.fetch = async () => { calls++; return calls === 1 ? { ok: false, status: 503, text: async () => 'busy' } : { ok: true, status: 201, text: async () => '{}' }; };
    await sendEmail('ayesha@gmail.com', 'Retry', '<p>x</p>'); assert.equal(calls, 2);                  // temporary problem: tried again
  });
  globalThis.fetch = realFetch;
  const logs = await MailLog.find().sort({ at: 1 }).lean();
  assert.deepEqual(logs.map((l) => l.ok), [true, false, true]); assert.ok(logs[1].hint);
});

test('admin: system check, email test, and order emails carry the order details', async () => {
  assert.equal((await request(app).get('/api/admin/health').set(cust.h)).status, 403);
  const h = await request(app).get('/api/admin/health').set(admin.h);
  assert.equal(h.status, 200); assert.ok('mail' in h.body && 'payments' in h.body && h.body.payments.cards === 'demo');
  const bodies = [];
  await withEnv({ BREVO_API_KEY: 'key', EMAIL_FROM: 'shop@threadly.pk', ADMIN_EMAIL: 'owner@threadly.pk' }, async () => {
    globalThis.fetch = async (url, init) => { bodies.push(JSON.parse(init.body)); return { ok: true, status: 201, text: async () => '{}' }; };
    const t = await request(app).post('/api/admin/mail-test').set(admin.h).send({ to: 'me@gmail.com' });
    assert.equal(t.body.ok, true);
    const p = await makeProduct({ name: 'Rose Suit', price: 2500 });
    await placeOrder(cust, p);
    await new Promise((r) => setTimeout(r, 400));                                                      // messages are sent in the background
    const mail = bodies.find((b) => b.to[0].email === cust.user.email);
    assert.ok(mail && /confirmed/.test(mail.subject)); assert.ok(mail.htmlContent.includes('Rose Suit') && mail.htmlContent.includes('PKR'));
    assert.ok(bodies.some((b) => b.to[0].email === 'owner@threadly.pk'), 'the owner gets a new-order alert');
  });
  globalThis.fetch = realFetch;
});

test('refund: Stripe order is refunded through Stripe, others are marked; only paid orders', async () => {
  const p = await makeProduct();
  const o = await placeOrder(cust, p, { paymentMethod: 'card' });
  assert.equal((await request(app).post(`/api/orders/${o._id}/refund`).set(admin.h)).status, 400);      // unpaid
  await Order.updateOne({ _id: o._id }, { paymentStatus: 'Paid', txnId: 'pi_123' });
  const calls = [];
  await withEnv({ STRIPE_SECRET_KEY: 'sk_test_x' }, async () => {
    globalThis.fetch = async (url, init) => { calls.push([url, String(init.body)]); return { ok: true, status: 200, json: async () => ({ id: 're_1' }) }; };
    const r = await request(app).post(`/api/orders/${o._id}/refund`).set(admin.h);
    assert.equal(r.body.via, 'stripe');
  });
  globalThis.fetch = realFetch;
  assert.ok(calls[0][0].endsWith('/v1/refunds') && calls[0][1].includes('pi_123'));
  assert.equal((await Order.findById(o._id)).paymentStatus, 'Refunded');
  assert.equal((await request(app).post(`/api/orders/${o._id}/refund`).set(cust.h)).status, 403);
});

test('wallet: admin confirming the transfer marks it paid and records the time', async () => {
  const p = await makeProduct();
  await withEnv({ JAZZCASH_NUMBER: '03001112222' }, async () => {
    const o = await placeOrder(cust, p, { paymentMethod: 'wallet', txnId: 'TXN123456' });
    assert.equal(o.paymentStatus, 'Pending verification');
    await request(app).patch(`/api/orders/${o._id}`).set(admin.h).send({ paymentStatus: 'Paid' });
    const saved = await Order.findById(o._id);
    assert.equal(saved.paymentStatus, 'Paid'); assert.ok(saved.paidAt);
  });
});

test('stripe webhook: needs a valid signature, then marks the order paid once', async () => {
  const p = await makeProduct({ price: 2000 });
  const o = await placeOrder(cust, p, { paymentMethod: 'card' });
  const payload = JSON.stringify({ type: 'checkout.session.completed', data: { object: { client_reference_id: String(o._id), payment_status: 'paid', currency: 'pkr', amount_total: o.total * 100, payment_intent: 'pi_abc' } } });
  await withEnv({ STRIPE_WEBHOOK_SECRET: 'whsec_test' }, async () => {
    const t = Math.floor(Date.now() / 1000);
    const sig = (secret) => `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`;
    const send = (s) => request(app).post('/api/stripe/webhook').set('Content-Type', 'application/json').set('stripe-signature', s).send(payload);
    assert.equal((await send(sig('wrong'))).status, 400);
    assert.equal((await Order.findById(o._id)).paymentStatus, 'Unpaid');
    assert.equal((await send(sig('whsec_test'))).status, 200);
    const saved = await Order.findById(o._id);
    assert.equal(saved.paymentStatus, 'Paid'); assert.equal(saved.txnId, 'pi_abc');
    assert.equal((await send(sig('whsec_test'))).status, 200);                                         // Stripe may repeat itself: still fine
  });
});
