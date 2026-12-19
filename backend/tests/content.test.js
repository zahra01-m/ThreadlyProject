// Blog, banners, newsletter + unsubscribe, cart saving, campaigns, abandoned carts, admin dashboard numbers, AI admin tools
import { test, before, after } from 'node:test';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, makeProduct, placeOrder, deliver, models } from './helpers.js';
import { token } from '../mail.js';

const { Post, Banner, Subscriber, Cart, Campaign, User } = models;
let admin, cust;
before(async () => { await connect('content'); admin = await makeAdmin(); cust = await makeUser({ name: 'Cust' }); });
after(disconnect);

test('blog: admin creates posts, public sees only published ones, slugs stay unique', async () => {
  const body = { title: 'Winter Outfit Ideas!', excerpt: 'Short', body: 'word '.repeat(450), image: '/products/a.jpg' };
  assert.equal((await request(app).post('/api/posts').set(cust.h).send(body)).status, 403);
  assert.equal((await request(app).post('/api/posts').set(admin.h).send({ title: 'x' })).status, 400);
  const a = await request(app).post('/api/posts').set(admin.h).send(body);
  assert.equal(a.status, 201); assert.equal(a.body.slug, 'winter-outfit-ideas'); assert.equal(a.body.image, '/products/a.jpg');
  const b = await request(app).post('/api/posts').set(admin.h).send({ ...body, image: 'javascript:alert(1)' });
  assert.notEqual(b.body.slug, a.body.slug); assert.equal(b.body.image, '');            // unsafe image link removed
  await Post.create({ title: 'Draft', slug: 'draft', excerpt: 'e', body: 'b', published: false });
  const list = (await request(app).get('/api/posts')).body;
  assert.equal(list.length, 2); assert.equal(list[0].body, undefined); assert.equal(list[0].readMins, 2);
  assert.equal((await request(app).get('/api/posts/winter-outfit-ideas')).body.title, 'Winter Outfit Ideas!');
  assert.equal((await request(app).get('/api/posts/draft')).status, 404);
  assert.equal((await request(app).get('/api/posts/missing')).status, 404);
  assert.equal((await request(app).get('/api/admin/posts').set(admin.h)).body.length, 3); // admin sees drafts too
});

test('blog: admin can change the cover image and delete', async () => {
  const id = (await Post.findOne({ slug: 'winter-outfit-ideas' })).id;
  const r = await request(app).patch(`/api/posts/${id}`).set(admin.h).send({ image: 'https://res.cloudinary.com/x/y.jpg', title: 'Winter 2' });
  assert.equal(r.body.image, 'https://res.cloudinary.com/x/y.jpg'); assert.equal(r.body.title, 'Winter 2');
  assert.equal((await request(app).patch('/api/posts/nope').set(admin.h).send({})).status, 404);
  assert.equal((await request(app).delete(`/api/posts/${id}`).set(admin.h)).status, 200);
  assert.equal((await request(app).get('/api/posts/winter-outfit-ideas')).status, 404);
});

test('banners: validation, show on shop only when active, toggle, delete', async () => {
  assert.equal((await request(app).post('/api/banners').set(admin.h).send({ image: 'http://x/y.jpg' })).status, 400);
  assert.equal((await request(app).post('/api/banners').set(admin.h).send({ image: 'https://x/y.jpg', link: 'ftp://bad' })).status, 400);
  assert.equal((await request(app).post('/api/banners').set(cust.h).send({ image: 'https://x/y.jpg' })).status, 403);
  const b = await request(app).post('/api/banners').set(admin.h).send({ image: 'https://x/y.jpg', title: 'Eid Sale', link: '/?category=Eid' });
  assert.equal(b.status, 201);
  assert.equal((await request(app).get('/api/banners')).body.length, 1);
  await request(app).patch(`/api/banners/${b.body._id}`).set(admin.h).send({ active: false });
  assert.equal((await request(app).get('/api/banners')).body.length, 0);
  assert.equal((await request(app).get('/api/admin/banners').set(admin.h)).body.length, 1);
  await request(app).delete(`/api/banners/${b.body._id}`).set(admin.h);
  assert.equal(await Banner.countDocuments(), 0);
});

test('newsletter: subscribe, bad email, unsubscribe link needs the right token', async () => {
  assert.equal((await request(app).post('/api/subscribe').send({ email: 'not-an-email' })).status, 400);
  assert.equal((await request(app).post('/api/subscribe').send({ email: 'Fan@Test.com' })).status, 200);
  const s = await Subscriber.findOne({ email: 'fan@test.com' });
  assert.ok(s);
  assert.equal((await request(app).get(`/api/unsubscribe?type=sub&id=${s.id}&t=wrong`)).status, 400);
  const ok = await request(app).get(`/api/unsubscribe?type=sub&id=${s.id}&t=${token(s.id)}`);
  assert.equal(ok.status, 200);
  assert.equal((await Subscriber.findById(s.id)).unsubscribed, true);
  await request(app).post('/api/subscribe').send({ email: 'fan@test.com' });          // subscribing again turns it back on
  assert.equal((await Subscriber.findById(s.id)).unsubscribed, false);
});

test('newsletter: subscribe is limited to 5 per minute', async () => {
  let last;
  for (let i = 0; i < 7; i++) last = await request(app).post('/api/subscribe').send({ email: `f${i}@test.com` });
  assert.equal(last.status, 429);
});

test('email-open tracking pixel returns a gif and marks the email opened', async () => {
  const c = await Campaign.create({ name: 'n', segment: 'newsletter', subject: 's', body: 'b', sentAt: new Date(), recipients: [{ email: 'a@test.com', variant: 'A', sent: true }] });
  const r = await request(app).get(`/api/track/${c.id}/${c.recipients[0].id}`);
  assert.equal(r.status, 200); assert.equal(r.headers['content-type'], 'image/gif');
  assert.equal((await Campaign.findById(c.id)).recipients[0].opened, true);
  assert.equal((await request(app).get('/api/track/x/y')).status, 200); // junk ids never break emails
});

test('saved cart: store, replace, clear when empty (needs login)', async () => {
  const p = await makeProduct();
  const item = { product: String(p._id), name: p.name, size: 'M', color: 'Black', qty: 2, price: 2000 };
  assert.equal((await request(app).post('/api/cart').send({ items: [item] })).status, 401);
  await request(app).post('/api/cart').set(cust.h).send({ items: [item] });
  assert.equal((await Cart.findOne({ user: cust.id })).items[0].qty, 2);
  await request(app).post('/api/cart').set(cust.h).send({ items: [{ ...item, qty: 3 }] });
  assert.equal(await Cart.countDocuments({ user: cust.id }), 1);
  await request(app).post('/api/cart').set(cust.h).send({ items: [] });
  assert.equal(await Cart.countDocuments({ user: cust.id }), 0);
});

test('abandoned carts: counted after the waiting time, reminder marks them sent', async () => {
  const u = await makeUser({ name: 'Leaver' });
  await Cart.create({ user: u.id, items: [{ name: 'X', size: 'M', color: 'Black', qty: 1, price: 10 }] });
  assert.equal((await request(app).get('/api/admin/abandoned?minutes=1440').set(admin.h)).body.count, 0); // too fresh
  await Cart.updateOne({ user: u.id }, { updatedAt: new Date(Date.now() - 2 * 864e5) }, { timestamps: false });
  assert.equal((await request(app).get('/api/admin/abandoned?minutes=1440').set(admin.h)).body.count, 1);
  assert.equal((await request(app).get('/api/admin/abandoned').set(cust.h)).status, 403);
  // sending needs the email service; with it off nothing is marked as sent
  const send = await request(app).post('/api/admin/abandoned/send').set(admin.h).send({ minutes: 1440 });
  assert.equal(send.status, 200); assert.equal(typeof send.body.sent, 'number');
});

test('campaigns: segments, validation, create and list', async () => {
  await Subscriber.deleteMany({}); await Subscriber.create({ email: 'one@test.com' });
  const seg = await request(app).get('/api/admin/segments').set(admin.h);
  assert.equal(seg.status, 200); assert.equal(seg.body.newsletter, 1); assert.ok('prospect' in seg.body);
  assert.equal((await request(app).post('/api/admin/campaigns').set(admin.h).send({ name: 'x', segment: 'nope', subject: 's', body: 'b' })).status, 400);
  assert.equal((await request(app).post('/api/admin/campaigns').set(admin.h).send({ name: 'x', segment: 'repeat', subject: 's', body: 'b' })).status, 400); // nobody in segment
  const ok = await request(app).post('/api/admin/campaigns').set(admin.h).send({ name: 'Eid', segment: 'newsletter', subject: 'A', subjectB: 'B', body: 'Hello {name}' });
  assert.equal(ok.status, 201); assert.equal(ok.body.recipients, 1);
  const list = await request(app).get('/api/admin/campaigns').set(admin.h);
  assert.equal(list.body[0].name, 'Eid');
  assert.equal((await request(app).get('/api/admin/campaigns').set(cust.h)).status, 403);
});

test('admin dashboard: revenue, orders, top products, status counts, customers + segments', async () => {
  await models.Order.deleteMany({});
  const p = await makeProduct({ name: 'Top Seller', price: 1000, variants: [{ size: 'M', color: 'Black', stock: 10 }] });
  const u = await makeUser({ name: 'Shopper' });
  const o1 = await placeOrder(u, p); await deliver(admin, o1._id);
  await placeOrder(u, p);
  const cancelled = await placeOrder(u, p);
  await request(app).patch(`/api/orders/${cancelled._id}`).set(admin.h).send({ status: 'Cancelled' });
  const s = (await request(app).get('/api/admin/stats').set(admin.h)).body;
  assert.equal(s.orders, 2);                         // cancelled order is not counted
  assert.equal(s.revenue, 2 * 1250);
  assert.equal(s.average, 1250);
  assert.equal(s.top[0]._id, 'Top Seller'); assert.equal(s.top[0].qty, 2);
  assert.equal(s.days.length, 14); assert.equal(s.days.at(-1).value, 2500);
  assert.ok(s.byStatus.some((x) => x.label === 'Cancelled' && x.value === 1));
  assert.equal(s.repeatRate, 100);
  assert.ok(s.low.some((x) => x.name === 'Top Seller') === false); // stock 8 is not "low"
  assert.equal((await request(app).get('/api/admin/stats').set(cust.h)).status, 403);
  const cs = (await request(app).get('/api/admin/customers').set(admin.h)).body;
  const row = cs.find((c) => c.name === 'Shopper');
  assert.equal(row.orders, 2); assert.equal(row.spent, 2500); assert.equal(row.segment, 'repeat');
});

test('admin AI tools: need admin, and show a clear message when AI is not set up', async () => {
  assert.equal((await request(app).post('/api/ai/content').set(cust.h).send({ keywords: 'x' })).status, 403);
  const c = await request(app).post('/api/ai/content').set(admin.h).send({ keywords: 'red kurti' });
  assert.equal(c.status, 502); assert.equal(typeof c.body.error, 'string');
  assert.equal((await request(app).post('/api/ai/marketing').set(admin.h).send({ type: 'caption', topic: 'Eid' })).status, 502);
  const check = await request(app).get('/api/admin/ai-check').set(admin.h);
  assert.equal(check.status, 200);
});
