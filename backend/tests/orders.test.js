// Checkout: quote, delivery fee, coupons, flash sale, points, stock, COD / wallet / card, cancel, admin status, loyalty + referral points
import { test, before, after, beforeEach } from 'node:test';
import { rewardReferral } from '../accounts.js';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, makeProduct, stockOf, line, orderBody, placeOrder, deliver, models } from './helpers.js';

const { Coupon, Sale, User, Order } = models;
let admin, cust, p;
before(async () => { await connect('orders'); admin = await makeAdmin(); });
after(disconnect);
beforeEach(async () => {
  await Promise.all([Coupon.deleteMany({}), Sale.deleteMany({}), Order.deleteMany({})]);
  cust = await makeUser({ name: 'Ayesha' });
  p = await makeProduct({ price: 2000, variants: [{ size: 'M', color: 'Black', stock: 5 }] });
});
const quote = (body, u = cust) => request(app).post('/api/orders/quote').set(u.h).send(body);

test('config: cities, free-delivery limit, payment methods', async () => {
  const r = await request(app).get('/api/config');
  assert.equal(r.status, 200);
  assert.equal(r.body.freeFrom, 5000);
  assert.ok(r.body.cities.some((c) => c.name === 'Lahore'));
  assert.deepEqual(r.body.methods, ['cod', 'card']); // test-card mode on, no wallet configured
});

test('wallet appears as a payment method only when configured', async () => {
  process.env.JAZZCASH_NUMBER = '03001112222';
  try { assert.ok((await request(app).get('/api/config')).body.methods.includes('wallet')); }
  finally { process.env.JAZZCASH_NUMBER = ''; }
  process.env.CARD_DEMO = 'off';
  try { assert.deepEqual((await request(app).get('/api/config')).body.methods, ['cod']); }
  finally { process.env.CARD_DEMO = ''; }
});

test('quote: login needed, city needed, empty cart, bad quantity, unknown product', async () => {
  assert.equal((await request(app).post('/api/orders/quote').send({})).status, 401);
  assert.equal((await quote({ items: [line(p)] })).status, 400);                                  // no city
  assert.equal((await quote({ items: [], city: 'Lahore' })).status, 400);                         // empty
  assert.equal((await quote({ items: [line(p, 0)], city: 'Lahore' })).status, 400);               // qty 0
  assert.equal((await quote({ items: [{ ...line(p), product: 'zzz' }], city: 'Lahore' })).status, 400);
});

test('quote: delivery fee by city zone, free from PKR 5,000', async () => {
  assert.equal((await quote({ items: [line(p)], city: 'Lahore' })).body.total, 2250);
  assert.equal((await quote({ items: [line(p)], city: 'Peshawar' })).body.total, 2350);
  assert.equal((await quote({ items: [line(p)], city: 'Other city' })).body.total, 2450);
  const big = await quote({ items: [line(p, 3)], city: 'Other city' });
  assert.equal(big.body.fee, 0); assert.equal(big.body.total, 6000);
});

test('quote: coupon percent, expired / unknown coupon, first-order-only', async () => {
  const soon = new Date(Date.now() + 864e5), past = new Date(Date.now() - 864e5);
  await Coupon.create({ code: 'SAVE10', percent: 10, expiresAt: soon });
  await Coupon.create({ code: 'OLD', percent: 50, expiresAt: past });
  await Coupon.create({ code: 'FIRST', percent: 20, expiresAt: soon, firstOrderOnly: true });
  const ok = await quote({ items: [line(p)], city: 'Lahore', coupon: ' save10 ' });
  assert.equal(ok.body.subtotal, 2000); assert.equal(ok.body.discount, 200); assert.equal(ok.body.total, 1800 + 250);
  assert.equal((await quote({ items: [line(p)], city: 'Lahore', coupon: 'OLD' })).status, 400);
  assert.equal((await quote({ items: [line(p)], city: 'Lahore', coupon: 'NOPE' })).status, 400);
  assert.equal((await quote({ items: [line(p)], city: 'Lahore', coupon: 'FIRST' })).status, 200);
  await placeOrder(cust, p);
  const again = await quote({ items: [line(p)], city: 'Lahore', coupon: 'FIRST' });
  assert.equal(again.status, 400); assert.match(again.body.error, /first order/i);
});

test('quote: flash sale lowers the price of the sale products only', async () => {
  const other = await makeProduct({ price: 1000 });
  await Sale.create({ products: [p._id], percent: 25, startAt: new Date(Date.now() - 1000), endAt: new Date(Date.now() + 864e5) });
  const r = await quote({ items: [line(p), line(other)], city: 'Lahore' });
  assert.equal(r.body.lines.find((l) => l.name === p.name && l.price === 1500) !== undefined, true);
  assert.equal(r.body.subtotal, 1500 + 1000);
  const cur = await request(app).get('/api/sale');
  assert.equal(cur.body.percent, 25);
});

test('quote: points reduce the total (never below zero for goods)', async () => {
  await User.updateOne({ _id: cust.id }, { points: 500 });
  const r = await quote({ items: [line(p)], city: 'Lahore', usePoints: true });
  assert.equal(r.body.pointsUsed, 500); assert.equal(r.body.total, 2000 - 500 + 250);
});

test('order (COD): saved, stock reduced, shows in "my orders"', async () => {
  const o = await placeOrder(cust, p, { qty: 1 });
  assert.equal(o.status, 'Pending'); assert.equal(o.paymentStatus, 'Unpaid'); assert.equal(o.total, 2250);
  assert.equal(o.deliveryFee, 250); assert.equal(o.items[0].price, 2000);
  assert.equal(await stockOf(p._id), 4);
  const mine = await request(app).get('/api/orders/mine').set(cust.h);
  assert.equal(mine.body.length, 1);
  const other = await makeUser();
  assert.equal((await request(app).get('/api/orders/mine').set(other.h)).body.length, 0); // nobody else's orders
});

test('order: validation (name/address, phone format, payment method, wallet txn id)', async () => {
  const post = (extra) => request(app).post('/api/orders').set(cust.h).send(orderBody(p, extra));
  assert.equal((await post({ name: '' })).status, 400);
  assert.equal((await post({ address: '' })).status, 400);
  assert.equal((await post({ phone: '12345' })).status, 400);
  assert.equal((await post({ phone: '0300-123 4567' })).status, 201);   // spaces and dashes are fine
  assert.equal((await post({ phone: '+923001234567' })).status, 201);
  assert.equal((await post({ paymentMethod: 'bitcoin' })).status, 400);
  assert.equal((await post({ paymentMethod: 'wallet', txnId: 'abc' })).status, 400); // wallet is not configured
  assert.equal((await request(app).post('/api/orders').send(orderBody(p))).status, 401);
});

test('order (wallet): needs a transaction id and waits for verification', async () => {
  process.env.EASYPAISA_NUMBER = '03451234567';
  try {
    const post = (txnId) => request(app).post('/api/orders').set(cust.h).send(orderBody(p, { paymentMethod: 'wallet', txnId }));
    assert.equal((await post('12')).status, 400);
    const ok = await post('TXN123456');
    assert.equal(ok.status, 201); assert.equal(ok.body.paymentStatus, 'Pending verification'); assert.equal(ok.body.txnId, 'TXN123456');
  } finally { process.env.EASYPAISA_NUMBER = ''; }
});

test('order: out of stock is refused and nothing is changed', async () => {
  const r = await request(app).post('/api/orders').set(cust.h).send(orderBody(p, { items: [line(p, 6)] }));
  assert.equal(r.status, 400); assert.match(r.body.error, /out of stock/);
  assert.equal(await stockOf(p._id), 5);
  assert.equal(await Order.countDocuments(), 0);
});

test('order: if the 2nd item is out of stock, the 1st item stock is given back', async () => {
  const q = await makeProduct({ name: 'Scarce', variants: [{ size: 'M', color: 'Black', stock: 1 }] });
  const r = await request(app).post('/api/orders').set(cust.h).send(orderBody(p, { items: [line(p, 2), line(q, 2)] }));
  assert.equal(r.status, 400);
  assert.equal(await stockOf(p._id), 5); assert.equal(await stockOf(q._id), 1);
});

test('order: last item cannot be bought twice at once', async () => {
  const q = await makeProduct({ variants: [{ size: 'M', color: 'Black', stock: 1 }] });
  const u2 = await makeUser();
  const [r1, r2] = await Promise.all([cust, u2].map((u) => request(app).post('/api/orders').set(u.h).send(orderBody(q))));
  assert.deepEqual([r1.status, r2.status].sort(), [201, 400]);
  assert.equal(await stockOf(q._id), 0);
});

test('order: points are spent, and covering the whole bill makes a free "points" order', async () => {
  await User.updateOne({ _id: cust.id }, { points: 300 });
  const o = await placeOrder(cust, p, { usePoints: true });
  assert.equal(o.pointsUsed, 300); assert.equal(o.total, 2000 - 300 + 250);
  assert.equal((await User.findById(cust.id)).points, 0);
  const rich = await makeUser({ points: 100000 });
  const free = await placeOrder(rich, p, { usePoints: true });
  assert.equal(free.total, 250); // goods paid by points, only delivery is left
});

test('order: coupon is applied to the saved total', async () => {
  await Coupon.create({ code: 'HALF', percent: 50, expiresAt: new Date(Date.now() + 864e5) });
  const o = await placeOrder(cust, p, { coupon: 'half' });
  assert.equal(o.total, 1000 + 250); assert.equal(o.discount, 1000);
});

test('card (test mode): order waits for payment, bad cards fail, good card pays once', async () => {
  const o = await placeOrder(cust, p, { paymentMethod: 'card' });
  assert.equal(o.needsCard, true); assert.equal(o.paymentStatus, 'Unpaid');
  const pay = (card) => request(app).post(`/api/orders/${o._id}/pay-card`).set(cust.h).send(card);
  const good = { number: '4242 4242 4242 4242', expiry: '12/45', cvc: '123', holder: 'Ayesha K' };
  assert.equal((await pay({ ...good, number: '4242424242424241' })).status, 400);          // fails the card check
  const declined = await pay({ ...good, number: '4000000000000002' });
  assert.equal(declined.status, 400); assert.match(declined.body.error, /declined/);
  assert.equal((await request(app).post(`/api/orders/${o._id}/pay-card`).set((await makeUser()).h).send(good)).status, 400); // not their order
  const ok = await pay(good);
  assert.equal(ok.status, 200); assert.equal(ok.body.paid, true); assert.equal(ok.body.last4, '4242'); assert.equal(ok.body.brand, 'Visa');
  const saved = await Order.findById(o._id);
  assert.equal(saved.paymentStatus, 'Paid'); assert.match(saved.txnId, /^TEST-/);
  assert.equal(saved.cardLast4, '4242'); assert.equal(JSON.stringify(saved).includes('4242424242424242'), false); // full number never stored
  assert.equal((await pay(good)).status, 400); // second payment refused
});

test('card: /pay on a card order in test mode, and "confirm" for a paid order', async () => {
  const o = await placeOrder(cust, p, { paymentMethod: 'card' });
  assert.deepEqual((await request(app).post(`/api/orders/${o._id}/pay`).set(cust.h)).body, { demo: true });
  assert.equal((await request(app).post(`/api/orders/${o._id}/pay`).set(cust.h)).status, 200);
  assert.equal((await request(app).get(`/api/stripe/confirm?order=${o._id}`).set(cust.h)).status, 400); // Stripe not set up
  await request(app).post(`/api/orders/${o._id}/pay-card`).set(cust.h).send({ number: '4242424242424242', expiry: '12/45', cvc: '123', holder: 'Ayesha' });
  const c = await request(app).get(`/api/stripe/confirm?order=${o._id}`).set(cust.h);
  assert.deepEqual(c.body, { paid: true, total: o.total });
  assert.equal((await request(app).post(`/api/orders/${o._id}/pay`).set(cust.h)).status, 400); // already paid
});

test('stripe webhook is refused without a valid signature', async () => {
  assert.equal((await request(app).post('/api/stripe/webhook').set('Content-Type', 'application/json').send('{}')).status, 400);
});

test('customer cancel: stock and points come back; only Pending orders', async () => {
  await User.updateOne({ _id: cust.id }, { points: 200 });
  const o = await placeOrder(cust, p, { items: [line(p, 2)], usePoints: true });
  assert.equal(await stockOf(p._id), 3); assert.equal((await User.findById(cust.id)).points, 0);
  const stranger = await makeUser();
  assert.equal((await request(app).post(`/api/orders/${o._id}/cancel`).set(stranger.h)).status, 400);
  assert.equal((await request(app).post(`/api/orders/${o._id}/cancel`).set(cust.h)).status, 200);
  assert.equal(await stockOf(p._id), 5); assert.equal((await User.findById(cust.id)).points, 200);
  assert.equal((await Order.findById(o._id)).status, 'Cancelled');
  assert.equal((await request(app).post(`/api/orders/${o._id}/cancel`).set(cust.h)).status, 400); // already cancelled
  assert.equal((await request(app).post('/api/orders/xyz/cancel').set(cust.h)).status, 404);
});

test('cancelling a paid order marks it "Refund due"', async () => {
  const o = await placeOrder(cust, p, { paymentMethod: 'card' });
  await request(app).post(`/api/orders/${o._id}/pay-card`).set(cust.h).send({ number: '4242424242424242', expiry: '12/45', cvc: '123', holder: 'Ayesha' });
  await request(app).post(`/api/orders/${o._id}/cancel`).set(cust.h);
  assert.equal((await Order.findById(o._id)).paymentStatus, 'Refund due');
});

test('admin: list orders, ship with tracking, delivery marks COD paid + sets delivery date', async () => {
  const o = await placeOrder(cust, p);
  assert.equal((await request(app).get('/api/orders').set(admin.h)).body.length, 1);
  const ship = await request(app).patch(`/api/orders/${o._id}`).set(admin.h).send({ status: 'Shipped', courier: 'TCS', trackingNumber: 'T123' });
  assert.equal(ship.body.status, 'Shipped'); assert.equal(ship.body.courier, 'TCS'); assert.equal(ship.body.trackingNumber, 'T123');
  const del = await deliver(admin, o._id);
  assert.equal(del.status, 'Delivered'); assert.equal(del.paymentStatus, 'Paid'); assert.ok(del.deliveredAt);
  assert.equal((await request(app).patch(`/api/orders/${o._id}`).set(cust.h).send({ status: 'Shipped' })).status, 403);
  assert.equal((await request(app).patch('/api/orders/nope').set(admin.h).send({})).status, 404);
  assert.equal((await request(app).patch(`/api/orders/${o._id}`).set(admin.h).send({ status: 'Flying' })).status, 400);
});

test('admin: a delivered order cannot be cancelled, a cancelled one cannot be reopened', async () => {
  const o1 = await placeOrder(cust, p); await deliver(admin, o1._id);
  assert.equal((await request(app).patch(`/api/orders/${o1._id}`).set(admin.h).send({ status: 'Cancelled' })).status, 400);
  const o2 = await placeOrder(cust, p);
  assert.equal((await request(app).patch(`/api/orders/${o2._id}`).set(admin.h).send({ status: 'Cancelled' })).status, 200);
  assert.equal((await request(app).patch(`/api/orders/${o2._id}`).set(admin.h).send({ status: 'Shipped' })).status, 400);
});

test('admin cancel puts stock back', async () => {
  const o = await placeOrder(cust, p, { items: [line(p, 2)] });
  assert.equal(await stockOf(p._id), 3);
  await request(app).patch(`/api/orders/${o._id}`).set(admin.h).send({ status: 'Cancelled' });
  assert.equal(await stockOf(p._id), 5);
});

test('loyalty points: 1 point per PKR 100, given once only', async () => {
  const o = await placeOrder(cust, p);                      // total 2250 -> 22 points
  await deliver(admin, o._id);
  assert.equal((await User.findById(cust.id)).points, 22);
  await request(app).patch(`/api/orders/${o._id}`).set(admin.h).send({ status: 'Delivered' }); // again
  assert.equal((await User.findById(cust.id)).points, 22);
});

test('referral reward: friend and new customer both get points once, after a big enough delivered order', async () => {
  const friend = await makeUser({ name: 'Friend' });
  const code = (await request(app).get('/api/me').set(friend.h)).body.referralCode;
  const s = await request(app).post('/api/signup').send({ name: 'Newbie', email: `newbie${Date.now()}@test.com`, password: 'password123', ref: code });
  const newbie = { id: (await User.findOne({ name: 'Newbie' })).id, h: { Authorization: `Bearer ${s.body.token}` } };
  await User.updateOne({ _id: newbie.id }, { emailVerified: true });   // rewards need a verified email
  const o = await placeOrder(newbie, p);                    // 2250 >= minimum 1000
  await deliver(admin, o._id);
  assert.equal((await User.findById(friend.id)).points, 100);
  assert.equal((await User.findById(newbie.id)).points, 100 + 22);
  const o2 = await placeOrder(newbie, p); await deliver(admin, o2._id);
  assert.equal((await User.findById(friend.id)).points, 100); // reward is one time
  const me = await request(app).get('/api/me').set(friend.h);
  assert.equal(me.body.referred, 1); assert.equal(me.body.rewarded, 1);
});

test('sales and coupons: admin creates them, bad input is refused, admin can list and delete', async () => {
  const bad = await request(app).post('/api/sales').set(admin.h).send({ products: [String(p._id)], percent: 20, startAt: '2030-01-02', endAt: '2030-01-01' });
  assert.equal(bad.status, 400);
  assert.equal((await request(app).post('/api/sales').set(cust.h).send({})).status, 403);
  const sale = await request(app).post('/api/sales').set(admin.h).send({ products: [String(p._id)], percent: 20, startAt: '2030-01-01', endAt: '2030-01-02' });
  assert.equal(sale.status, 201);
  assert.equal((await request(app).get('/api/sales').set(admin.h)).body[0].names[0], p.name);
  assert.equal((await request(app).delete(`/api/sales/${sale.body._id}`).set(admin.h)).status, 200);
  assert.equal((await request(app).post('/api/coupons').set(admin.h).send({ code: 'bad', percent: 95, expiresAt: '2031-01-01' })).status, 400);
  const c = await request(app).post('/api/coupons').set(admin.h).send({ code: 'eid20', percent: 20, expiresAt: '2031-01-01' });
  assert.equal(c.status, 201); assert.equal(c.body.code, 'EID20');
  assert.equal((await request(app).post('/api/coupons').set(admin.h).send({ code: 'EID20', percent: 5, expiresAt: '2031-01-01' })).status, 400); // duplicate
  assert.equal((await request(app).get('/api/coupons').set(admin.h)).body.length, 1);
  assert.equal((await request(app).delete(`/api/coupons/${c.body._id}`).set(admin.h)).status, 200);
});

test('referral reward waits for a verified email, then is given once', async () => {
  const friend = await makeUser({ name: 'Inviter' });
  const code = (await request(app).get('/api/me').set(friend.h)).body.referralCode;
  const s = await request(app).post('/api/signup').send({ name: 'Unverified', email: `unv${Date.now()}@test.com`, password: 'password123', ref: code });
  const u = await User.findOne({ name: 'Unverified' });
  const newbie = { id: u.id, h: { Authorization: `Bearer ${s.body.token}` } };
  const o = await placeOrder(newbie, p); await deliver(admin, o._id);
  assert.equal((await User.findById(friend.id)).points, 0);              // not verified yet: no reward
  await User.updateOne({ _id: u.id }, { emailVerified: true });
  assert.equal(await rewardReferral(u.id), true);                        // verifying later gives the reward
  assert.equal((await User.findById(friend.id)).points, 100);
  assert.equal(await rewardReferral(u.id), false);                       // but only once
  assert.equal((await User.findById(friend.id)).points, 100);
});

test('coupon limits: total uses, per customer, cancelled order gives the use back', async () => {
  const soon = new Date(Date.now() + 864e5);
  await Coupon.create({ code: 'ONLY2', percent: 10, expiresAt: soon, maxUses: 2 });
  await Coupon.create({ code: 'ONCE', percent: 10, expiresAt: soon, perUser: 1 });
  const other = await makeUser(), third = await makeUser();
  const o1 = await placeOrder(cust, p, { coupon: 'only2' });
  assert.equal((await Order.findById(o1._id)).coupon, 'ONLY2');
  assert.equal((await Coupon.findOne({ code: 'ONLY2' })).usedCount, 1);
  await placeOrder(other, p, { coupon: 'ONLY2' });
  assert.equal((await Coupon.findOne({ code: 'ONLY2' })).usedCount, 2);
  const full = await quote({ items: [line(p)], city: 'Lahore', coupon: 'ONLY2' }, third);
  assert.equal(full.status, 400); assert.match(full.body.error, /fully used/);
  const blocked = await request(app).post('/api/orders').set(third.h).send(orderBody(p, { coupon: 'ONLY2' }));
  assert.equal(blocked.status, 400);
  assert.equal(await stockOf(p._id), 3);                                         // nothing was taken for the refused order
  await request(app).post(`/api/orders/${o1._id}/cancel`).set(cust.h);           // cancelling frees one use
  assert.equal((await Coupon.findOne({ code: 'ONLY2' })).usedCount, 1);
  assert.equal((await request(app).post('/api/orders').set(third.h).send(orderBody(p, { coupon: 'ONLY2' }))).status, 201);

  assert.equal((await quote({ items: [line(p)], city: 'Lahore', coupon: 'ONCE' })).status, 200);
  await placeOrder(cust, p, { coupon: 'ONCE' });
  const again = await quote({ items: [line(p)], city: 'Lahore', coupon: 'ONCE' });
  assert.equal(again.status, 400); assert.match(again.body.error, /already used/);
  assert.equal((await quote({ items: [line(p)], city: 'Lahore', coupon: 'ONCE' }, other)).status, 200); // others can still use it
});

test('coupon: last use cannot be taken twice at the same moment', async () => {
  await Coupon.create({ code: 'LASTONE', percent: 10, expiresAt: new Date(Date.now() + 864e5), maxUses: 1 });
  const a = await makeUser(), b = await makeUser();
  const [r1, r2] = await Promise.all([a, b].map((u) => request(app).post('/api/orders').set(u.h).send(orderBody(p, { coupon: 'LASTONE' }))));
  assert.deepEqual([r1.status, r2.status].sort(), [201, 400]);
  assert.equal((await Coupon.findOne({ code: 'LASTONE' })).usedCount, 1);
  assert.equal(await stockOf(p._id), 4);                                         // the refused order gave its stock back
});

test('admin creates a coupon with limits; other fields cannot be set (usedCount)', async () => {
  const r = await request(app).post('/api/coupons').set(admin.h).send({ code: 'lim5', percent: 15, expiresAt: '2031-01-01', maxUses: '5', perUser: '', usedCount: 99 });
  assert.equal(r.status, 201);
  assert.equal(r.body.maxUses, 5); assert.equal(r.body.perUser, undefined); assert.equal(r.body.usedCount, 0);
  assert.equal((await request(app).post('/api/coupons').set(admin.h).send({ code: 'bad0', percent: 15, expiresAt: '2031-01-01', maxUses: 0 })).status, 400);
});

test('order lists come in pages (admin 50 by default, ?limit, ?skip, ?status)', async () => {
  const many = await makeUser();
  await Order.insertMany(Array.from({ length: 60 }, (_, n) => ({ user: many.id, items: [], total: n, status: n % 2 ? 'Delivered' : 'Pending', createdAt: new Date(Date.now() - n * 1000) })));
  const get = (qs, u = admin) => request(app).get('/api/orders' + qs).set(u.h);
  assert.equal((await get('')).body.length, 50);
  assert.equal((await get('?limit=10')).body.length, 10);
  assert.equal((await get('?limit=500')).body.length, 60);                       // capped at 200, there are only 60
  const page2 = (await get('?limit=50&skip=50')).body;
  assert.equal(page2.length, 10);
  assert.equal((await get('?limit=10')).body[0].total, 0);                       // newest first
  assert.ok((await get('?status=Delivered&limit=100')).body.every((o) => o.status === 'Delivered'));
  assert.equal((await get('?status=Delivered&limit=100')).body.length, 30);
  const mine = await request(app).get('/api/orders/mine?limit=5&skip=5').set(many.h);
  assert.equal(mine.body.length, 5);
  assert.equal((await request(app).get('/api/orders/mine').set(many.h)).body.length, 60);
});

test('database indexes exist for the busy lookups', async () => {
  const names = async (M) => (await M.collection.indexes()).map((i) => i.name);
  assert.ok((await names(Order)).includes('user_1_createdAt_-1'));
  assert.ok((await names(Order)).includes('status_1_createdAt_-1'));
  assert.ok((await names(models.Review)).includes('product_1_createdAt_-1'));
  assert.ok((await names(models.Product)).includes('categories_1_createdAt_-1'));
  assert.ok((await names(models.Post)).includes('published_1_createdAt_-1'));
});
