// Shared test helpers. This file MUST be imported first in every test file:
// it sets safe environment values before the app is loaded, so tests can never
// send real emails / WhatsApp messages / card payments / AI calls, and can never touch your real database.
import assert from 'node:assert/strict';

const uri = process.env.TEST_MONGODB_URI;
if (!uri) throw new Error('Run the tests with "npm test" (it starts a temporary test database for you).');
// Safety: only a database on this computer is allowed (never MongoDB Atlas / your live data).
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(uri)) throw new Error('TEST_MONGODB_URI must point to a local database. Refusing to run.');

Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: 'test-secret-123', CLIENT_URL: 'http://localhost:3000', MONGODB_URI: uri,
  RENDER: '1', // skips the DNS override in server.js
  BREVO_API_KEY: '', EMAIL_FROM: '', TWILIO_SID: '', TWILIO_TOKEN: '', TWILIO_WHATSAPP_FROM: '',
  STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '', GEMINI_API_KEY: '', GOOGLE_CLIENT_ID: '',
  CLOUDINARY_CLOUD_NAME: 'testcloud', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's',
  JAZZCASH_NUMBER: '', EASYPAISA_NUMBER: '', BANK_DETAILS: '', CARD_DEMO: '', AUTO_ABANDONED: '',
  RATE_LIMIT: '100000', REFERRAL_POINTS: '100', REFERRAL_MIN_ORDER: '1000', RETURN_DAYS: '7', REFUND_DAYS: '7',
});
// No real internet inside tests: any accidental outside call fails loudly instead of sending something.
globalThis.fetch = async (url) => { throw new Error(`Network blocked in tests: ${String(url).slice(0, 60)}`); };
const log = console.error; // the app logs expected errors (e.g. "network blocked"), keep the test output clean
console.error = (...a) => { if (!/Network blocked|GEMINI_API_KEY is missing|Validation failed/.test(String(a[0]) + String(a[1] ?? ''))) log(...a); };

const { default: mongoose } = await import('mongoose');
const { default: jwt } = await import('jsonwebtoken');
const { default: bcrypt } = await import('bcryptjs');
export const { default: request } = await import('supertest');
export const models = await import('../models.js');
export const { default: app } = await import('../server.js');
export { mongoose, assert };
const { User, Product, Order } = models;

export async function connect(name) {
  await mongoose.connect(uri, { dbName: `threadly_test_${name}` });
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
export async function disconnect() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
export async function clean(...names) {
  for (const n of names) await models[n].deleteMany({});
}

let n = 0;
export async function makeUser({ role = 'customer', points = 0, name = 'Test User', email } = {}) {
  const user = await User.create({ name, email: email || `user${++n}-${Date.now()}@test.com`, role, points,
    passwordHash: await bcrypt.hash('password123', 4) });
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return { user, id: user.id, token, h: { Authorization: `Bearer ${token}` } };
}
export const makeAdmin = (o = {}) => makeUser({ role: 'admin', name: 'Admin', ...o });

export const makeProduct = (o = {}) => Product.create({ name: 'Test Kurti', price: 2000, categories: ['Kurtis'], image: '/products/a.jpg',
  description: 'nice', variants: [{ size: 'M', color: 'Black', stock: 5 }, { size: 'L', color: 'Black', stock: 0 }], ...o });
export const stockOf = async (id, size = 'M', color = 'Black') =>
  (await Product.findById(id)).variants.find((v) => v.size === size && v.color === color).stock;

export const line = (p, qty = 1, size = 'M', color = 'Black') => ({ product: String(p._id), qty, size, color });
export const orderBody = (p, extra = {}) => ({ items: [line(p)], name: 'Ayesha', address: 'House 1, Street 2', city: 'Lahore',
  phone: '03001234567', paymentMethod: 'cod', ...extra });
export async function placeOrder(user, p, extra = {}) {
  const r = await request(app).post('/api/orders').set(user.h).send(orderBody(p, extra));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}
export async function deliver(admin, orderId) {
  const r = await request(app).patch(`/api/orders/${orderId}`).set(admin.h).send({ status: 'Delivered' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
}
