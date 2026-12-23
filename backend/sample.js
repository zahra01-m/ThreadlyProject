import bcrypt from 'bcryptjs';
import { User, Product, Order, Review, Coupon, Sale, Subscriber, Cart, Campaign } from './models.js';
import { shipping, FREE_FROM } from './delivery.js';

// "Load sample data": fills an empty shop with realistic customers, orders, reviews, a flash sale, coupons and more,
// so the admin dashboard, the reviews and the order pages can be shown in a demo. Everything created here is marked
// `sample: true`, so "Remove sample data" deletes exactly that and nothing else. Products and stock are never changed.
export const SAMPLE_PASSWORD = 'Sample@123';
const PEOPLE = [
  ['Zahra Ali', 'Lahore'], ['Ayesha Khan', 'Lahore'], ['Hira Malik', 'Karachi'], ['Sana Ahmed', 'Islamabad'], ['Maryam Siddiqui', 'Faisalabad'],
  ['Zoya Butt', 'Multan'], ['Fatima Noor', 'Rawalpindi'], ['Iqra Rauf', 'Vehari'], ['Hania Tariq', 'Peshawar'],
];
export const emailOf = (name) => `${name.split(' ')[0].toLowerCase()}.sample@example.com`; // example.com never receives real mail

const REVIEWS = {
  5: [['Absolutely love it', 'The fabric is soft and the stitching is neat. It looks exactly like the photos and the colour is beautiful.'],
    ['Worth every rupee', 'Got so many compliments at the function. Delivery was quick and the packing was careful.'],
    ['Perfect fit', 'Size M fits perfectly. Very comfortable to wear all day, will order again.'],
    ['Bohat acha', 'Quality bohat achi hai aur rang bilkul photo jaisa hai. Delivery bhi time par hui.'],
    ['Lovely for Eid', 'Ordered it for Eid and it was perfect. The embroidery looks rich and the dupatta is lovely.']],
  4: [['Very good, small thing', 'Beautiful dress and good quality. The sleeves are a little long for me but I can easily adjust them.'],
    ['Nice quality', 'Fabric is good and the colour is true. Delivery took one day more than expected.'],
    ['Happy with it', 'Fits well and looks elegant. I would like more colour options.']],
  3: [['Decent', 'The design is nice but the fabric is thinner than I expected. Fine for summer.'],
    ['Okay for the price', 'Stitching is okay. Colour was slightly lighter than the picture.']],
  2: [['Not what I hoped', 'The size ran small for me and the colour looked different in daylight.']],
  1: [['Disappointed', 'The size was too small and I had to ask for an exchange.']],
};
const REPLIES = {
  low: 'We are sorry about this. Please ask for an exchange from My Orders, the team will help you choose the right size.',
  high: 'Thank you for your lovely words! We are so happy you like it. 💕',
};
const COURIERS = ['TCS', 'Leopards', 'PostEx', 'Trax'];

function rng(seed) { // the same numbers every time, so the sample looks the same on every computer
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export async function sampleStatus() {
  const [users, orders, reviews, coupons, sales, subs, carts] = await Promise.all([
    User.countDocuments({ sample: true }), Order.countDocuments({ sample: true }), Review.countDocuments({ sample: true }),
    Coupon.countDocuments({ sample: true }), Sale.countDocuments({ sample: true }), Subscriber.countDocuments({ sample: true }), Cart.countDocuments({ sample: true })]);
  return { loaded: users > 0, users, orders, reviews, coupons, sales, subscribers: subs, carts, password: SAMPLE_PASSWORD,
    logins: users ? PEOPLE.map(([name]) => emailOf(name)) : [] };
}

export async function clearSample() {
  const gone = {};
  gone.reviews = (await Review.deleteMany({ sample: true })).deletedCount;
  gone.orders = (await Order.deleteMany({ sample: true })).deletedCount;
  gone.carts = (await Cart.deleteMany({ sample: true })).deletedCount;
  gone.coupons = (await Coupon.deleteMany({ sample: true })).deletedCount;
  gone.sales = (await Sale.deleteMany({ sample: true })).deletedCount;
  gone.subscribers = (await Subscriber.deleteMany({ sample: true })).deletedCount;
  gone.campaigns = (await Campaign.deleteMany({ sample: true })).deletedCount;
  gone.users = (await User.deleteMany({ sample: true })).deletedCount;
  return gone;
}

export async function loadSample({ adminId, reset = false } = {}) {
  if (reset) await clearSample();
  else if (await User.exists({ sample: true })) return { already: true, ...(await sampleStatus()) };

  const pool = await Product.find({ 'variants.stock': { $gt: 0 } }).select('name price image categories variants').limit(300).lean();
  if (pool.length < 4) throw new Error('Add some products first (npm run seed), then load the sample data.');
  const rand = rng(2026);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const chance = (p) => rand() < p;
  const day = 864e5, now = Date.now();
  const hash = await bcrypt.hash(SAMPLE_PASSWORD, 8);

  // ---- customers ----
  // An account with a sample email may already exist (for example, signed up by hand). Reuse it instead of failing.
  const users = [];
  for (const [i, [name, city]] of PEOPLE.entries()) {
    users.push(await User.findOneAndUpdate({ email: emailOf(name) }, {
      $set: { name, passwordHash: hash, role: 'customer', emailVerified: true, sample: true, wishlist: Array.from({ length: 3 + (i % 3) }, () => pick(pool)._id) },
      $setOnInsert: { referralCode: `THSMP${i + 1}` },
    }, { upsert: true, new: true }));
  }
  const cityOf = Object.fromEntries(PEOPLE.map(([n, c]) => [n, c]));

  // ---- coupons and a flash sale ----
  const coupons = [{ code: 'SAMPLE10', percent: 10, expiresAt: new Date(now + 30 * day), maxUses: 200, perUser: 3 },
    { code: 'EID20', percent: 20, expiresAt: new Date(now + 20 * day), maxUses: 100, perUser: 1 }];
  for (const c of coupons) await Coupon.updateOne({ code: c.code }, { $setOnInsert: { ...c, usedCount: 0, sample: true } }, { upsert: true });
  const onSale = pool.filter((p) => (p.categories || []).includes('Sale')).slice(0, 12);
  const saleProducts = (onSale.length >= 3 ? onSale : pool.slice(0, 8)).map((p) => p._id);
  await Sale.create({ products: saleProducts, percent: 25, startAt: new Date(now - 3600e3), endAt: new Date(now + 3 * day), sample: true });

  // ---- orders over the last 30 days ----
  const buyers = [...users, ...(adminId ? [{ _id: adminId, name: 'Admin', admin: true }] : [])];
  const docs = [];
  const N = 38;
  for (let n = 0; n < N; n++) {
    const u = n < 2 && adminId ? buyers[buyers.length - 1] : buyers[Math.floor(rand() * users.length)];
    const city = u.admin ? 'Lahore' : cityOf[u.name];
    const age = n < 2 ? (n === 0 ? 9 : 0.4) : rand() * 29.5; // days ago
    const createdAt = new Date(now - age * day);
    const items = [];
    for (let k = 0, count = 1 + Math.floor(rand() * 3); k < count; k++) {
      const p = pick(pool), v = pick(p.variants.filter((x) => x.stock > 0).length ? p.variants.filter((x) => x.stock > 0) : p.variants);
      if (items.some((i) => String(i.product) === String(p._id))) continue;
      items.push({ product: p._id, name: p.name, price: p.price, size: v.size, color: v.color, qty: chance(0.2) ? 2 : 1 });
    }
    const goods = items.reduce((t, i) => t + i.price * i.qty, 0);
    const coupon = chance(0.18) ? 'SAMPLE10' : undefined;
    const discount = coupon ? Math.round(goods * 0.1) : 0;
    const fee = goods - discount >= FREE_FROM ? 0 : (shipping(city)?.fee ?? 350);
    const method = n === 1 && adminId ? 'cod' : chance(0.55) ? 'cod' : chance(0.65) ? 'card' : 'wallet';
    let status = age > 6 ? (chance(0.78) ? 'Delivered' : chance(0.5) ? 'Cancelled' : 'Shipped') : age > 2 ? (chance(0.6) ? 'Shipped' : 'Pending') : 'Pending';
    if (n === 0 && adminId) status = 'Delivered';
    if (n === 1 && adminId) status = 'Pending';
    const delivered = status === 'Delivered';
    const deliveredAt = delivered ? new Date(+createdAt + (3 + Math.floor(rand() * 3)) * day) : undefined;
    const paid = method !== 'cod' ? (status === 'Cancelled' ? 'Refunded' : method === 'wallet' && status === 'Pending' ? 'Pending verification' : 'Paid') : delivered ? 'Paid' : 'Unpaid';
    const total = goods - discount + fee;
    docs.push({
      user: u._id, items, total, discount, coupon, deliveryFee: fee, name: u.admin ? 'Admin (sample order)' : u.name, phone: `0300${String(1000000 + Math.floor(rand() * 8999999))}`,
      address: `House ${1 + Math.floor(rand() * 90)}, Street ${1 + Math.floor(rand() * 20)}, ${city}`, city, paymentMethod: method, paymentStatus: paid, status,
      ...(method === 'card' && paid !== 'Unpaid' && { cardBrand: chance(0.7) ? 'Visa' : 'Mastercard', cardLast4: String(1000 + Math.floor(rand() * 8999)), txnId: `TEST-${(n + 1).toString(16).toUpperCase().padStart(4, '0')}${Math.floor(rand() * 9999)}`, paidAt: createdAt }),
      ...(method === 'wallet' && { txnId: `JC${700000000 + Math.floor(rand() * 99999999)}` }),
      ...((status === 'Shipped' || delivered) && { courier: pick(COURIERS), trackingNumber: String(Math.floor(1e9 + rand() * 9e9)) }),
      ...(delivered && { deliveredAt, pointsAwarded: true }), sample: true, createdAt, updatedAt: deliveredAt || createdAt,
    });
  }
  // two returns: one waiting for the admin, one approved
  const recent = docs.filter((o) => o.status === 'Delivered' && now - +o.deliveredAt < 6 * day && !o.user.equals?.(adminId));
  if (recent[0]) recent[0].returnReq = { kind: 'Return', reason: 'Wrong size / fit', details: 'The size is a little tight on the shoulders.', items: [0], status: 'Requested', requestedAt: new Date(now - 0.5 * day) };
  if (recent[1]) recent[1].returnReq = { kind: 'Exchange', reason: 'Colour or fabric different from photos', details: 'Would like the same design in another colour.', items: [0], status: 'Approved', requestedAt: new Date(now - 1.5 * day), adminNote: 'Please send the parcel back with the original tag.' };
  // Zahra (the first customer) always gets two delivered orders: one with a return already requested, and one to try a return on
  [true, false].forEach((withReturn, n) => {
    const p = pool[n], v = p.variants.find((x) => x.stock > 0) || p.variants[0];
    const fee = p.price >= FREE_FROM ? 0 : (shipping('Lahore')?.fee ?? 350);
    const createdAt = new Date(now - (5 - n) * day), deliveredAt = new Date(now - (2 - n) * day);
    docs.push({
      user: users[0]._id, items: [{ product: p._id, name: p.name, price: p.price, size: v.size, color: v.color, qty: 1 }],
      total: p.price + fee, discount: 0, deliveryFee: fee, name: users[0].name, phone: '03001234567', address: 'House 12, Street 4, Lahore', city: 'Lahore',
      paymentMethod: 'cod', paymentStatus: 'Paid', status: 'Delivered', courier: COURIERS[n], trackingNumber: `100000000${n + 1}`,
      deliveredAt, pointsAwarded: true, sample: true, createdAt, updatedAt: deliveredAt,
      ...(withReturn && { returnReq: { kind: 'Return', reason: 'Wrong size / fit', details: 'The size is too tight, I would like to return it.', items: [0], status: 'Requested', requestedAt: new Date(now - 3600e3) } }),
    });
  });
  const orders = await Order.insertMany(docs, { timestamps: false });

  // points for delivered orders (1 point per PKR 100)
  for (const u of users) {
    const pts = orders.filter((o) => String(o.user) === String(u._id) && o.status === 'Delivered').reduce((t, o) => t + Math.floor(o.total / 100), 0);
    if (pts) await User.updateOne({ _id: u._id }, { points: pts });
  }

  // ---- reviews for delivered items (one per customer and product) ----
  const seen = new Set(), reviews = [];
  for (const o of orders.filter((x) => x.status === 'Delivered')) {
    if (!chance(0.8) && !(adminId && String(o.user) === String(adminId))) continue;
    const item = pick(o.items);
    const key = `${o.user}-${item.product}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const r = rand(), rating = r < 0.56 ? 5 : r < 0.84 ? 4 : r < 0.94 ? 3 : r < 0.98 ? 2 : 1;
    const [title, text] = pick(REVIEWS[rating]);
    const person = users.find((u) => String(u._id) === String(o.user));
    const createdAt = new Date(+o.deliveredAt + (1 + Math.floor(rand() * 5)) * day);
    if (createdAt > now) continue;
    reviews.push({
      product: item.product, user: o.user, name: person?.name || 'Admin', rating, title, text, sample: true,
      fit: rating <= 2 ? 'Runs small' : pick(['True to size', 'True to size', 'True to size', 'Runs small', 'Runs large']),
      helpful: users.filter((u) => String(u._id) !== String(o.user) && chance(0.35)).map((u) => u._id),
      ...(rating <= 3 || chance(0.3) ? { reply: rating <= 3 ? REPLIES.low : REPLIES.high, replyAt: new Date(+createdAt + day) } : {}),
      createdAt, updatedAt: createdAt,
    });
  }
  await Review.insertMany(reviews, { timestamps: false });

  // ---- newsletter, abandoned carts and one email campaign ----
  const subs = Array.from({ length: 8 }, (_, i) => ({ email: `reader${i + 1}.sample@example.com`, sample: true }));
  await Subscriber.insertMany(subs, { timestamps: false }).catch(() => {});
  for (const u of users.slice(0, 2)) {
    const p = pick(pool), v = p.variants.find((x) => x.stock > 0) || p.variants[0];
    await Cart.insertMany([{ user: u._id, items: [{ product: p._id, name: p.name, size: v.size, color: v.color, qty: 1, price: p.price }], sample: true,
      createdAt: new Date(now - 2 * day), updatedAt: new Date(now - 2 * day) }], { timestamps: false }).catch(() => {});
  }
  await Campaign.create({ name: 'Winter sale announcement (sample)', segment: 'newsletter', subject: 'Winter sale: up to 25% off', subjectB: 'Your winter wardrobe is on sale', body: 'Hi {name},\n\nOur winter sale has started. Shop shawls, sweaters and suits at special prices.',
    sentAt: new Date(now - 5 * day), sample: true,
    recipients: subs.map((s, i) => ({ kind: 'sub', email: s.email, name: 'there', variant: i % 2 ? 'B' : 'A', sent: true, opened: chance(i % 2 ? 0.7 : 0.45) })) });

  return { already: false, ...(await sampleStatus()) };
}
