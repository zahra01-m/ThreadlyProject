// Signup, login, "my account", referral code, admin-only protection, rate limit
import { test, before, after } from 'node:test';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, models } from './helpers.js';

before(() => connect('auth'));
after(disconnect);

test('health check', async () => {
  const r = await request(app).get('/api/health');
  assert.equal(r.status, 200);
});

test('signup: validation, success, duplicate email', async () => {
  const bad = await request(app).post('/api/signup').send({ name: 'A', email: 'a@test.com', password: 'short' });
  assert.equal(bad.status, 400);
  assert.equal((await request(app).post('/api/signup').send({ email: 'a@test.com', password: 'longenough1' })).status, 400);
  const ok = await request(app).post('/api/signup').send({ name: 'Zahra', email: 'Zahra@Test.com', password: 'password123' });
  assert.equal(ok.status, 201);
  assert.ok(ok.body.token); assert.equal(ok.body.role, 'customer'); assert.equal(ok.body.name, 'Zahra');
  const dup = await request(app).post('/api/signup').send({ name: 'Z2', email: 'zahra@test.com', password: 'password123' });
  assert.equal(dup.status, 400); // same email, any letter case
});

test('login: correct, wrong password, unknown email', async () => {
  await request(app).post('/api/signup').send({ name: 'Sara', email: 'sara@test.com', password: 'password123' });
  const ok = await request(app).post('/api/login').send({ email: 'SARA@test.com', password: 'password123' });
  assert.equal(ok.status, 200); assert.ok(ok.body.token);
  assert.equal((await request(app).post('/api/login').send({ email: 'sara@test.com', password: 'wrongpass1' })).status, 401);
  assert.equal((await request(app).post('/api/login').send({ email: 'nobody@test.com', password: 'password123' })).status, 401);
});

test('/api/me needs login and returns account + referral info', async () => {
  assert.equal((await request(app).get('/api/me')).status, 401);
  assert.equal((await request(app).get('/api/me').set('Authorization', 'Bearer garbage')).status, 401);
  const u = await makeUser({ name: 'Mina', points: 40 });
  const r = await request(app).get('/api/me').set(u.h);
  assert.equal(r.status, 200);
  assert.equal(r.body.name, 'Mina'); assert.equal(r.body.points, 40);
  assert.match(r.body.referralCode, /^TH[A-Z0-9]{5}$/); // older accounts get a code on first visit
  assert.equal(r.body.referred, 0);
  assert.equal(r.body.reward, 100); assert.equal(r.body.minOrder, 1000);
});

test('referral: signing up with a friend\'s code links the accounts', async () => {
  const friend = await makeUser({ name: 'Friend' });
  const code = (await request(app).get('/api/me').set(friend.h)).body.referralCode;
  const s = await request(app).post('/api/signup').send({ name: 'New', email: 'new@test.com', password: 'password123', ref: code.toLowerCase() });
  assert.equal(s.status, 201);
  const created = await models.User.findOne({ email: 'new@test.com' });
  assert.equal(String(created.referredBy), friend.id);
  assert.equal((await request(app).get('/api/me').set(friend.h)).body.referred, 1);
});

test('admin-only routes reject visitors and customers', async () => {
  const c = await makeUser(); const a = await makeAdmin();
  assert.equal((await request(app).get('/api/orders')).status, 401);
  const r = await request(app).get('/api/orders').set(c.h);
  assert.equal(r.status, 403); assert.equal(r.body.error, 'Admins only');
  assert.equal((await request(app).get('/api/orders').set(a.h)).status, 200);
});

test('Google login says "not set up" instead of crashing', async () => {
  const r = await request(app).post('/api/google').send({ credential: 'x.y.z' });
  assert.equal(r.status, 401);
});

test('security headers are sent', async () => {
  const r = await request(app).get('/api/health');
  assert.equal(r.headers['x-frame-options'], 'DENY');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
});

test('too many login attempts get blocked (429)', async () => {
  let last;
  for (let i = 0; i < 14; i++) last = await request(app).post('/api/login').send({ email: 'x@test.com', password: 'whatever12' });
  assert.equal(last.status, 429);
});
