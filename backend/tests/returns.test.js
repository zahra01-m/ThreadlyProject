// Return / exchange policy and the whole request -> approve -> received -> refund flow
import { test, before, after, beforeEach } from 'node:test';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, makeProduct, stockOf, line, placeOrder, deliver, models } from './helpers.js';

const { Order } = models;
let admin, cust, p, q, order;
before(async () => { await connect('returns'); admin = await makeAdmin(); });
after(disconnect);
beforeEach(async () => {
  await Order.deleteMany({});
  cust = await makeUser();
  p = await makeProduct({ price: 2000, variants: [{ size: 'M', color: 'Black', stock: 5 }] });
  q = await makeProduct({ price: 1000, name: 'Second item', variants: [{ size: 'M', color: 'Black', stock: 5 }] });
  order = await placeOrder(cust, p, { items: [line(p), line(q, 2)] });   // items: [p x1 = 2000, q x2 = 2000]
});
const ask = (id, body, u = cust) => request(app).post(`/api/orders/${id}/return`).set(u.h).send(body);
const act = (id, body) => request(app).patch(`/api/orders/${id}/return`).set(admin.h).send(body);
const valid = { kind: 'Return', reason: 'Wrong size / fit', items: [0] };

test('policy: days, refund days and reasons are public', async () => {
  const r = await request(app).get('/api/returns/policy');
  assert.equal(r.status, 200);
  assert.equal(r.body.days, 7); assert.equal(r.body.refundDays, 7);
  assert.ok(r.body.reasons.includes('Other') && r.body.reasons.length === 6);
});

test('request: login needed; only for your own order; only after delivery', async () => {
  assert.equal((await request(app).post(`/api/orders/${order._id}/return`).send(valid)).status, 401);
  assert.equal((await ask(order._id, valid, await makeUser())).status, 404);
  assert.equal((await ask('bad-id', valid)).status, 404);
  const r = await ask(order._id, valid);
  assert.equal(r.status, 400); assert.match(r.body.error, /after the order is delivered/);
});

test('request: reason, details and item checks', async () => {
  await deliver(admin, order._id);
  assert.equal((await ask(order._id, { ...valid, reason: 'because' })).status, 400);
  assert.equal((await ask(order._id, { ...valid, reason: 'Other' })).status, 400);                // needs details
  assert.equal((await ask(order._id, { ...valid, reason: 'Other', details: 'ok' })).status, 400); // too short
  assert.equal((await ask(order._id, { ...valid, items: [] })).status, 400);
  assert.equal((await ask(order._id, { ...valid, items: [9, -1] })).status, 400);                 // positions that do not exist
  const ok = await ask(order._id, { ...valid, reason: 'Other', details: 'The colour is different' });
  assert.equal(ok.status, 201); assert.equal(ok.body.returnReq.status, 'Requested');
});

test('request: only one request per order (even two quick clicks)', async () => {
  await deliver(admin, order._id);
  const [a, b] = await Promise.all([ask(order._id, valid), ask(order._id, valid)]);
  assert.deepEqual([a.status, b.status].sort(), [201, 400]);
  assert.equal((await ask(order._id, valid)).status, 400);
});

test('request: refused after the return window (7 days) is over', async () => {
  await deliver(admin, order._id);
  await Order.updateOne({ _id: order._id }, { deliveredAt: new Date(Date.now() - 8 * 864e5) });
  const r = await ask(order._id, valid);
  assert.equal(r.status, 400); assert.match(r.body.error, /return period/);
  await Order.updateOne({ _id: order._id }, { deliveredAt: new Date(Date.now() - 6 * 864e5) });
  assert.equal((await ask(order._id, valid)).status, 201); // day 6 is still fine
});

test('exchange request is saved as an Exchange', async () => {
  await deliver(admin, order._id);
  const r = await ask(order._id, { kind: 'Exchange', reason: 'Wrong size / fit', items: [0, 1] });
  assert.equal(r.body.returnReq.kind, 'Exchange'); assert.deepEqual(r.body.returnReq.items, [0, 1]);
});

test('admin: full return flow -> approved -> received (stock back) -> refunded (paid order)', async () => {
  await deliver(admin, order._id);
  await Order.updateOne({ _id: order._id }, { paymentStatus: 'Paid' });
  await ask(order._id, { ...valid, items: [0, 1] });
  assert.equal(await stockOf(p._id), 4); assert.equal(await stockOf(q._id), 3);
  assert.equal((await act(order._id, { status: 'Approved', adminNote: 'send it' })).body.returnReq.status, 'Approved');
  const rec = await act(order._id, { status: 'Received' });
  assert.equal(rec.body.returnReq.restocked, true);
  assert.equal(await stockOf(p._id), 5); assert.equal(await stockOf(q._id), 5);
  await act(order._id, { status: 'Received' });                      // repeating does not restock twice
  assert.equal(await stockOf(p._id), 5);
  const ref = await act(order._id, { status: 'Refunded' });
  assert.equal(ref.body.returnReq.status, 'Refunded'); assert.ok(ref.body.returnReq.resolvedAt);
  assert.equal(ref.body.paymentStatus, 'Refunded');
  assert.equal(ref.body.returnReq.adminNote, 'send it');
});

test('admin: partial return only restocks the chosen items', async () => {
  await deliver(admin, order._id);
  await ask(order._id, { ...valid, items: [1] });                    // only the 2 x second item
  await act(order._id, { status: 'Approved' }); await act(order._id, { status: 'Received' });
  assert.equal(await stockOf(p._id), 4); assert.equal(await stockOf(q._id), 5);
});

test('admin: rejected request ends the flow', async () => {
  await deliver(admin, order._id);
  await ask(order._id, valid);
  const r = await act(order._id, { status: 'Rejected', adminNote: 'Item used' });
  assert.equal(r.body.returnReq.status, 'Rejected'); assert.ok(r.body.returnReq.resolvedAt);
  assert.equal((await act(order._id, { status: 'Approved' })).status, 400);
});

test('admin: steps cannot be skipped; exchange is not "Refunded"; return is not "Exchanged"', async () => {
  await deliver(admin, order._id);
  await ask(order._id, valid);
  assert.equal((await act(order._id, { status: 'Received' })).status, 400);   // must approve first
  assert.equal((await act(order._id, { status: 'Refunded' })).status, 400);
  await act(order._id, { status: 'Approved' }); await act(order._id, { status: 'Received' });
  assert.equal((await act(order._id, { status: 'Exchanged' })).status, 400);  // it is a Return
  assert.equal((await act(order._id, { status: 'Refunded' })).status, 200);

  const o2 = await placeOrder(cust, p); await deliver(admin, o2._id);
  await ask(o2._id, { kind: 'Exchange', reason: 'Wrong size / fit', items: [0] });
  await act(o2._id, { status: 'Approved' }); await act(o2._id, { status: 'Received' });
  assert.equal((await act(o2._id, { status: 'Refunded' })).status, 400);
  assert.equal((await act(o2._id, { status: 'Exchanged' })).body.returnReq.status, 'Exchanged');
});

test('admin endpoint is protected and needs an existing request', async () => {
  assert.equal((await request(app).patch(`/api/orders/${order._id}/return`).set(cust.h).send({ status: 'Approved' })).status, 403);
  assert.equal((await act(order._id, { status: 'Approved' })).status, 404);   // no request yet
  assert.equal((await act('bad', { status: 'Approved' })).status, 404);
});
