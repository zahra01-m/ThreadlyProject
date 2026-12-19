// Product list / filters / pagination / detail / admin create-edit-delete / image upload signature
import { test, before, after } from 'node:test';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, makeProduct } from './helpers.js';

let admin, cust, a, b, c;
before(async () => {
  await connect('products');
  admin = await makeAdmin(); cust = await makeUser();
  a = await makeProduct({ name: 'Red Abaya', price: 3000, categories: ['Abayas'] });
  b = await makeProduct({ name: 'Blue Kurti', price: 1500, categories: ['Kurtis'], variants: [{ size: 'S', color: 'Blue', stock: 0 }] });
  c = await makeProduct({ name: 'Green Shawl (Wool)', price: 4500, categories: ['Shawls'], variants: [{ size: 'Free', color: 'Green', stock: 2 }] });
});
after(disconnect);

const list = async (qs = '') => (await request(app).get('/api/products' + qs)).body;

test('lists all products', async () => assert.equal((await list()).length, 3));
test('filter by category', async () => assert.deepEqual((await list('?category=Kurtis')).map((p) => p.name), ['Blue Kurti']));
test('search by name (case-insensitive, special characters are safe)', async () => {
  assert.equal((await list('?q=abaya')).length, 1);
  assert.equal((await list('?q=' + encodeURIComponent('(Wool)'))).length, 1);
  assert.equal((await list('?q=' + encodeURIComponent('.*'))).length, 0);
});
test('filter by max price', async () => assert.equal((await list('?max=2000')).length, 1));
test('filter by size only shows sizes that are in stock', async () => {
  assert.equal((await list('?size=M')).length, 1);
  assert.equal((await list('?size=S')).length, 0); // S exists but stock is 0
});
test('sort low / high', async () => {
  assert.deepEqual((await list('?sort=low')).map((p) => p.price), [1500, 3000, 4500]);
  assert.deepEqual((await list('?sort=high')).map((p) => p.price), [4500, 3000, 1500]);
});
test('pagination returns only card fields', async () => {
  const p1 = await list('?limit=2&skip=0'), p2 = await list('?limit=2&skip=2');
  assert.equal(p1.length, 2); assert.equal(p2.length, 1);
  assert.deepEqual(Object.keys(p1[0]).sort(), ['_id', 'categories', 'image', 'name', 'price']);
  assert.notEqual(p1[0]._id, p2[0]._id);
});

test('product detail, bad id and missing id', async () => {
  const r = await request(app).get(`/api/products/${a._id}`);
  assert.equal(r.status, 200); assert.equal(r.body.name, 'Red Abaya');
  assert.ok('sizeChartRows' in r.body);
  assert.equal((await request(app).get('/api/products/not-an-id')).status, 404);
  assert.equal((await request(app).get('/api/products/64b64b64b64b64b64b64b64b')).status, 404);
});

test('only admin can create / edit / delete products', async () => {
  const body = { name: 'New Dupatta', price: 999, categories: ['Dupattas'], variants: [{ size: 'Free', color: 'Pink', stock: 4 }] };
  assert.equal((await request(app).post('/api/products').send(body)).status, 401);
  assert.equal((await request(app).post('/api/products').set(cust.h).send(body)).status, 403);
  const made = await request(app).post('/api/products').set(admin.h).send(body);
  assert.equal(made.status, 201);
  const id = made.body._id;
  const edit = await request(app).put(`/api/products/${id}`).set(admin.h).send({ price: 1200 });
  assert.equal(edit.body.price, 1200);
  assert.equal((await request(app).put(`/api/products/${id}`).set(admin.h).send({ price: -5 })).status >= 400, true); // negative price rejected
  assert.equal((await request(app).delete(`/api/products/${id}`).set(cust.h)).status, 403);
  assert.equal((await request(app).delete(`/api/products/${id}`).set(admin.h)).status, 200);
  assert.equal((await request(app).get(`/api/products/${id}`)).status, 404);
});

test('image upload signature is admin-only and signed', async () => {
  assert.equal((await request(app).get('/api/upload-signature').set(cust.h)).status, 403);
  const r = await request(app).get('/api/upload-signature').set(admin.h);
  assert.equal(r.status, 200);
  assert.match(r.body.signature, /^[a-f0-9]{40}$/);
  assert.equal(r.body.cloud, 'testcloud');
});

test('size recommendation tool: input check + calculated answer when AI is off', async () => {
  const s = await makeProduct({ name: 'Stitched', variants: ['S', 'M', 'L'].map((size) => ({ size, color: 'Black', stock: 3 })) });
  const bad = await request(app).post('/api/ai/size').send({ productId: String(s._id), height: 10, weight: 60 });
  assert.equal(bad.status, 400);
  const ok = await request(app).post('/api/ai/size').send({ productId: String(s._id), height: 160, weight: 60, fit: 'regular' });
  assert.equal(ok.status, 200); assert.equal(ok.body.size, 'M');
  const none = await request(app).post('/api/ai/size').send({ productId: String(c._id), height: 160, weight: 60 });
  assert.equal(none.status, 400); // "Free" size has no chart
});

test('recommendations: same-category items, never the product itself', async () => {
  const x = await makeProduct({ name: 'Rec X', categories: ['Tops'] });
  const y = await makeProduct({ name: 'Rec Y', categories: ['Tops'] });
  const r = await request(app).get(`/api/products/${x._id}/recommendations`);
  assert.equal(r.status, 200);
  const names = r.body.map((p) => p.name);
  assert.ok(names.includes('Rec Y')); assert.ok(!names.includes('Rec X'));
  assert.deepEqual((await request(app).get('/api/products/64b64b64b64b64b64b64b64b/recommendations')).body, []);
});

test('chat assistant works without AI key (local answer) and rejects empty message', async () => {
  const r = await request(app).post('/api/ai/chat').send({ message: 'abaya dikhao' });
  assert.equal(r.status, 200);
  assert.equal(typeof r.body.reply, 'string'); assert.ok(Array.isArray(r.body.products));
  assert.equal((await request(app).post('/api/ai/chat').send({ message: '   ' })).status, 400);
});
