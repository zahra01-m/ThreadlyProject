// Signup, login, "my account", referral code, admin-only protection, rate limit
import { test, before, after } from 'node:test';
import bcrypt from 'bcryptjs';
import { assert, request, app, connect, disconnect, makeUser, makeAdmin, models } from './helpers.js';

const realFetch = globalThis.fetch;
// Catches the emails the app would send (instead of really sending them) so the test can read the links
function captureMail() {
  const sent = [];
  process.env.BREVO_API_KEY = 'k'; process.env.EMAIL_FROM = 'shop@test.com';
  globalThis.fetch = async (url, opt) => {
    if (!String(url).includes('brevo')) throw new Error('Network blocked in tests: ' + url);
    sent.push({ to: JSON.parse(opt.body).to[0].email, html: JSON.parse(opt.body).htmlContent });
    return { ok: true, text: async () => '' };
  };
  return { sent, stop() { globalThis.fetch = realFetch; process.env.BREVO_API_KEY = ''; process.env.EMAIL_FROM = ''; },
    link: (i = -1) => sent.at(i).html.match(/href="([^"]+)"/)[1] };
}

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

test('forgot password: same answer for unknown emails, reset link is emailed to real ones', async () => {
  const mail = captureMail();
  try {
    const u = await makeUser({ name: 'Forgetful', email: 'forgetful@test.com' });
    assert.equal((await request(app).post('/api/forgot').send({ email: 'nobody@test.com' })).status, 200);
    assert.equal(mail.sent.length, 0);                                    // nothing sent, nothing revealed
    assert.equal((await request(app).post('/api/forgot').send({ email: 'not-an-email' })).status, 400);
    assert.equal((await request(app).post('/api/forgot').send({ email: 'Forgetful@Test.com' })).status, 200);
    assert.equal(mail.sent.length, 1); assert.equal(mail.sent[0].to, 'forgetful@test.com');
    assert.match(mail.link(), /^http:\/\/localhost:3000\/reset\?token=[a-f0-9]{64}$/);
    const saved = await models.User.findById(u.id);
    assert.ok(saved.resetHash); assert.equal(saved.resetHash.includes(mail.link().split('token=')[1]), false); // only a hash is stored
  } finally { mail.stop(); }
});

test('reset password: new password works once, old one stops, bad / old / expired links fail', async () => {
  const mail = captureMail();
  try {
    const u = await makeUser({ name: 'Resetter', email: 'resetter@test.com' });
    await request(app).post('/api/forgot').send({ email: 'resetter@test.com' });
    const token = mail.link().split('token=')[1];
    assert.equal((await request(app).post('/api/reset').send({ token, password: 'short' })).status, 400);
    assert.equal((await request(app).post('/api/reset').send({ token: 'wrong', password: 'newpassword1' })).status, 400);
    assert.equal((await request(app).post('/api/reset').send({ password: 'newpassword1' })).status, 400);
    assert.equal((await request(app).post('/api/reset').send({ token, password: 'newpassword1' })).status, 200);
    // checked straight against the saved password (the login route has its own 10-per-minute limit, used up by earlier tests)
    const saved = await models.User.findById(u.id);
    assert.equal(await bcrypt.compare('newpassword1', saved.passwordHash), true);
    assert.equal(await bcrypt.compare('password123', saved.passwordHash), false);
    assert.equal(saved.resetHash, undefined);                              // the used link is gone
    assert.equal((await request(app).post('/api/reset').send({ token, password: 'another-pass1' })).status, 400); // link works once
    await request(app).post('/api/forgot').send({ email: 'resetter@test.com' });
    const t2 = mail.link().split('token=')[1];
    await models.User.updateOne({ _id: u.id }, { resetExpires: new Date(Date.now() - 1000) });
    assert.equal((await request(app).post('/api/reset').send({ token: t2, password: 'another-pass1' })).status, 400); // expired
  } finally { mail.stop(); }
});

test('email verification: link verifies once, resend needs login, /me shows the status', async () => {
  const mail = captureMail();
  try {
    const u = await makeUser({ name: 'Verifier', email: 'verifier@test.com' });
    assert.equal((await request(app).post('/api/resend-verification')).status, 401);
    assert.equal((await request(app).get('/api/me').set(u.h)).body.emailVerified, false);
    assert.equal((await request(app).post('/api/resend-verification').set(u.h)).status, 200);
    assert.equal(mail.sent.at(-1).to, 'verifier@test.com');
    const link = mail.link();
    assert.match(link, /\/api\/verify-email\?token=[a-f0-9]{64}$/);
    const path = link.replace('http://localhost:5000', '');
    const ok = await request(app).get(path);
    assert.equal(ok.status, 302); assert.match(ok.headers.location, /\/login\?verified=1$/);
    assert.equal((await request(app).get('/api/me').set(u.h)).body.emailVerified, true);
    const again = await request(app).get(path);
    assert.match(again.headers.location, /verified=0$/);                  // the link works once
    assert.match((await request(app).get('/api/verify-email?token=junk')).headers.location, /verified=0$/);
    assert.deepEqual((await request(app).post('/api/resend-verification').set(u.h)).body, { ok: true, already: true });
  } finally { mail.stop(); }
});

test('too many login attempts get blocked (429)', async () => {
  let last;
  for (let i = 0; i < 14; i++) last = await request(app).post('/api/login').send({ email: 'x@test.com', password: 'whatever12' });
  assert.equal(last.status, 429);
});
