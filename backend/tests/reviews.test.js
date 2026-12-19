// Reviews (only after delivery), helpful votes, admin reply/delete, ratings, wishlist
import { test, before, after } from 'node:test';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, makeProduct, placeOrder, deliver } from './helpers.js';

let admin, buyer, other, p;
before(async () => { await connect('reviews'); admin = await makeAdmin(); buyer = await makeUser({ name: 'Buyer' }); other = await makeUser({ name: 'Other' }); p = await makeProduct(); });
after(disconnect);
const review = (body, u = buyer) => request(app).post(`/api/products/${p._id}/reviews`).set(u.h).send(body);

test('cannot review before the order is delivered', async () => {
  const s = await request(app).get(`/api/products/${p._id}/review-status`).set(buyer.h);
  assert.equal(s.body.canReview, false);
  const r = await review({ rating: 5 });
  assert.equal(r.status, 400); assert.match(r.body.error, /delivered/);
});

test('after delivery: rating is checked, review saved, edit replaces (one per customer)', async () => {
  const o = await placeOrder(buyer, p); await deliver(admin, o._id);
  assert.equal((await request(app).get(`/api/products/${p._id}/review-status`).set(buyer.h)).body.canReview, true);
  assert.equal((await review({ rating: 9 })).status, 400);
  assert.equal((await review({ rating: 0 })).status, 400);
  assert.equal((await review({ rating: 5, photo: 'https://evil.com/x.jpg' })).status, 400); // only our Cloudinary
  assert.equal((await review({ rating: 4, title: 'Nice', text: 'Good fabric', fit: 'True to size' })).status, 201);
  assert.equal((await review({ rating: 5, title: 'Great', fit: 'bogus' })).status, 201);   // updates the same review
  const list = (await request(app).get(`/api/products/${p._id}/reviews`)).body;
  assert.equal(list.length, 1);
  assert.equal(list[0].rating, 5); assert.equal(list[0].title, 'Great'); assert.equal(list[0].fit, '');
  assert.equal(list[0].name, 'Buyer'); assert.equal(list[0].mine, false); // visitors never see "mine"
  const mine = (await request(app).get(`/api/products/${p._id}/reviews`).set(buyer.h)).body;
  assert.equal(mine[0].mine, true);
  assert.equal((await request(app).get(`/api/products/${p._id}/review-status`).set(buyer.h)).body.review.rating, 5);
});

test('someone who did not buy cannot review; login needed', async () => {
  assert.equal((await review({ rating: 5 }, other)).status, 400);
  assert.equal((await request(app).post(`/api/products/${p._id}/reviews`).send({ rating: 5 })).status, 401);
  assert.deepEqual((await request(app).get('/api/products/not-valid/reviews')).body, []);
});

test('ratings summary shows average and count per product', async () => {
  const r = await request(app).get('/api/ratings');
  assert.deepEqual(r.body[String(p._id)], { avg: 5, count: 1 });
});

test('helpful vote: toggle on / off, not on your own review', async () => {
  const id = (await request(app).get(`/api/products/${p._id}/reviews`)).body[0]._id;
  const on = await request(app).post(`/api/reviews/${id}/helpful`).set(other.h);
  assert.deepEqual(on.body, { helped: true, count: 1 });
  assert.equal((await request(app).get(`/api/products/${p._id}/reviews`).set(other.h)).body[0].iHelped, true);
  assert.deepEqual((await request(app).post(`/api/reviews/${id}/helpful`).set(other.h)).body, { helped: false, count: 0 });
  assert.equal((await request(app).post(`/api/reviews/${id}/helpful`).set(buyer.h)).status, 400);
  assert.equal((await request(app).post('/api/reviews/zzz/helpful').set(other.h)).status, 404);
});

test('admin: list, reply, remove reply, delete; customers cannot', async () => {
  const all = await request(app).get('/api/reviews').set(admin.h);
  assert.equal(all.status, 200); assert.equal(all.body[0].productName, p.name);
  assert.equal((await request(app).get('/api/reviews').set(buyer.h)).status, 403);
  const id = all.body[0]._id;
  assert.equal((await request(app).patch(`/api/reviews/${id}/reply`).set(admin.h).send({ reply: 'Thank you!' })).status, 200);
  assert.equal((await request(app).get(`/api/products/${p._id}/reviews`)).body[0].reply, 'Thank you!');
  await request(app).patch(`/api/reviews/${id}/reply`).set(admin.h).send({ reply: '' });
  assert.equal((await request(app).get(`/api/products/${p._id}/reviews`)).body[0].reply, '');
  assert.equal((await request(app).patch(`/api/reviews/${id}/reply`).set(buyer.h).send({ reply: 'x' })).status, 403);
  assert.equal((await request(app).delete(`/api/reviews/${id}`).set(admin.h)).status, 200);
  assert.equal((await request(app).get(`/api/products/${p._id}/reviews`)).body.length, 0);
});

test('customer can delete their own review', async () => {
  await review({ rating: 3 });
  assert.equal((await request(app).delete(`/api/products/${p._id}/reviews/mine`).set(buyer.h)).status, 200);
  assert.equal((await request(app).get(`/api/products/${p._id}/reviews`)).body.length, 0);
});

test('review photo upload signature needs login', async () => {
  assert.equal((await request(app).get('/api/reviews/upload-signature')).status, 401);
  assert.match((await request(app).get('/api/reviews/upload-signature').set(buyer.h)).body.signature, /^[a-f0-9]{40}$/);
});

test('wishlist: save, list, remove', async () => {
  const q = await makeProduct({ name: 'Wish me' });
  assert.equal((await request(app).get('/api/wishlist')).status, 401);
  assert.deepEqual((await request(app).post(`/api/wishlist/${q._id}`).set(buyer.h)).body, { saved: true });
  assert.deepEqual((await request(app).get('/api/wishlist').set(buyer.h)).body.map((x) => x.name), ['Wish me']);
  assert.deepEqual((await request(app).post(`/api/wishlist/${q._id}`).set(buyer.h)).body, { saved: false });
  assert.equal((await request(app).get('/api/wishlist').set(buyer.h)).body.length, 0);
});
