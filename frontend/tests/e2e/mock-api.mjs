// A tiny fake backend used ONLY by the browser tests, so the website can be tested without a database.
import http from 'node:http';

const prods = Array.from({ length: 6 }, (_, i) => ({ _id: 'a'.repeat(23) + i, name: 'Rose Suit ' + i, price: 5000 + i, categories: ['Formal'],
  image: '/products/38_Winter_Edit_03.jpg', description: 'Soft fabric', variants: [{ _id: 'v' + i, size: 'M', color: 'Rose', stock: 4 }] }));
const posts = [
  { _id: '1', slug: 'winter-outfit-ideas', title: 'Winter Outfit Ideas', excerpt: 'Warm and stylish.', createdAt: '2026-11-01T00:00:00Z', readMins: 2,
    body: 'Intro text.\n\n## Start with layers\nA plain kurti with a cardigan.\n- one\n- two\n\n## Add a shawl\nGood shawl.' },
  { _id: '2', slug: 'custom-no-image', title: 'Custom Post', excerpt: 'No image set.', createdAt: '2026-11-05T00:00:00Z', readMins: 1, body: 'Hello' },
];
const order = (o) => ({ items: [{ name: 'Rose Formal 3-Piece', size: 'M', qty: 1, price: 6800 }], total: 7000, deliveryFee: 200, paymentMethod: 'cod', paymentStatus: 'Paid',
  name: 'Zahra', address: 'Street 1', city: 'Vehari', createdAt: '2026-12-10T08:00:00Z', ...o });
const orders = [
  order({ _id: 'b'.repeat(18) + '123456', status: 'Delivered', updatedAt: new Date().toISOString(), deliveredAt: new Date(Date.now() - 2 * 864e5).toISOString() }),
  order({ _id: 'c'.repeat(18) + '654321', status: 'Pending', paymentStatus: 'Unpaid' }),
];
const state = { logins: [], orders: [], coupons: [] };

export function startMock(port = 5055) {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    res.setHeader('content-type', 'application/json');
    for (const [k, v] of Object.entries({ origin: '*', headers: '*', methods: '*' })) res.setHeader('access-control-allow-' + k, v);
    if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
    const send = (data, code = 200) => { res.statusCode = code; res.end(JSON.stringify(data)); };
    let raw = ''; req.on('data', (c) => raw += c);
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      const p = u.pathname;
      if (p === '/__logins') return send(state.logins);
      if (p === '/__orders') return send(state.orders);
      if (p === '/api/coupons' && req.method === 'POST') { const c = { _id: 'k' + state.coupons.length, usedCount: 0, ...body }; state.coupons.push(c); return send(c, 201); }
      if (p === '/api/coupons' && req.method === 'GET' && req.headers.authorization) return send(state.coupons);
      if (p === '/api/cart') return send({ ok: true });
      if (p === '/api/orders/quote' && req.method === 'POST') {
        const city = { Lahore: { fee: 250, days: '2-4 days' }, 'Other city': { fee: 450, days: '4-7 days' } }[body.city];
        if (!Array.isArray(body.items) || !body.items.length) return send({ error: 'Cart is empty' }, 400);
        if (!city) return send({ error: 'Choose your city' }, 400);
        const subtotal = body.items.reduce((t, i) => t + i.price * i.qty, 0);
        let goods = subtotal;
        if (body.coupon) { if (String(body.coupon).toUpperCase() !== 'SAVE10') return send({ error: 'Coupon is invalid or expired' }, 400); goods = Math.round(subtotal * 0.9); }
        const fee = goods >= 5000 ? 0 : city.fee;
        return send({ lines: body.items, subtotal, discount: subtotal - goods, pointsUsed: 0, fee, days: city.days, total: goods + fee, points: 240 });
      }
      if (p === '/api/orders' && req.method === 'POST') {
        if (!/^(\+92|0)3\d{9}$/.test(String(body.phone || '').replace(/[\s-]/g, ''))) return send({ error: 'Enter a valid mobile number, e.g. 03001234567' }, 400);
        const o = { _id: 'd'.repeat(18) + String(100000 + state.orders.length), total: body.items.reduce((t, i) => t + i.price * i.qty, 0), needsCard: body.paymentMethod === 'card', ...body };
        state.orders.push(o);
        return send(o, 201);
      }
      if (/^\/api\/orders\/[^/]+\/pay-card$/.test(p) && req.method === 'POST') {
        if (String(body.number).replace(/\s/g, '') === '4000000000000002') return send({ error: 'Your card was declined (test card). Try 4242 4242 4242 4242.' }, 400);
        return send({ paid: true, brand: 'Visa', last4: String(body.number).replace(/\s/g, '').slice(-4) });
      }
      if (p === '/api/login' && req.method === 'POST') {
        state.logins.push(body.email);
        if (body.email === 'zahra@example.com' && body.password === 'password123') {
          const b64 = (d) => Buffer.from(JSON.stringify(d)).toString('base64url');
          return send({ token: `${b64({ alg: 'HS256' })}.${b64({ id: '1', role: 'customer', exp: 4102444800 })}.x`, name: 'Zahra', role: 'customer' });
        }
        return send({ error: 'Wrong email or password' }, 401);
      }
      if (p === '/api/forgot' && req.method === 'POST') return /@/.test(body.email || '') ? send({ ok: true }) : send({ error: 'Enter a valid email' }, 400);
      if (p === '/api/reset' && req.method === 'POST') return body.token === 'good-token' && String(body.password).length >= 8 ? send({ ok: true }) : send({ error: 'This link is not valid or has expired' }, 400);
      if (p === '/api/resend-verification' && req.method === 'POST') return send({ ok: true });
      if (p === '/api/products') return send(prods);
      if (p.startsWith('/api/products/') && p.endsWith('/reviews')) return send([]);
      if (p.startsWith('/api/products/') && p.endsWith('/recommendations')) return send([]);
      if (p.startsWith('/api/products/')) { const x = prods.find((q) => q._id === p.split('/').pop()); return x ? send({ ...x, sizeChartRows: null }) : send({ error: 'Product not found' }, 404); }
      if (p === '/api/ratings') return send({});
      if (p === '/api/sale') return send(null);
      if (p === '/api/banners') return send([]);
      if (p === '/api/config') return send({ cities: [{ name: 'Lahore', fee: 250, days: '2-4 days' }, { name: 'Other city', fee: 450, days: '4-7 days' }], freeFrom: 5000, methods: ['cod', 'card'], wallet: {}, cardMode: 'demo', holdMinutes: 60 });
      if (p === '/api/me') return send({ name: 'Zahra Mushtaq', email: 'zahra@example.com', points: 240, emailVerified: false, referralCode: 'THAB7K2', referred: 3, rewarded: 1, reward: 100, minOrder: 1000 });
      const loggedIn = Boolean(req.headers.authorization);
      if (p === '/api/orders/mine') return loggedIn ? send(orders) : send({ error: 'Please log in' }, 401);
      if (p === '/api/orders' && req.method === 'GET') return loggedIn ? send(orders) : send({ error: 'Please log in' }, 401);
      if (p === '/api/wishlist') return send([prods[0]]);
      if (p === '/api/posts') return send(posts.map(({ body: _b, ...r }) => r));
      if (p.startsWith('/api/posts/')) { const x = posts.find((q) => q.slug === p.split('/').pop()); return x ? send(x) : send({ error: 'Post not found' }, 404); }
      if (p === '/api/returns/policy') return send({ days: 7, refundDays: 7, reasons: ['Wrong size / fit', 'Changed my mind', 'Other'] });
      if (p === '/api/admin/posts') return send(posts);
      if ((p.startsWith('/api/admin/') || p === '/api/reviews' || p === '/api/coupons' || p === '/api/sales') && !loggedIn) return send({ error: 'Please log in' }, 401);
      if (p === '/api/admin/stats') return send({ revenue: 0, orders: 0, average: 0, customers: 0, products: 0, repeatRate: 0, days: [], byStatus: [], top: [], low: [] });
      if (p === '/api/admin/health') return send({ mail: { provider: 'none', from: null, problems: ['No email service is set up.'], sent24h: 0, failed24h: 0, recent: [], whatsapp: false, adminAlerts: false }, payments: { cards: 'demo', stripeWebhook: false }, ai: false, images: false, urls: {} });
      if (p === '/api/admin/sample') return send({ loaded: false, enabled: true, users: 0, orders: 0, reviews: 0, coupons: 0, sales: 0, password: 'Sample@123', logins: [] });
      if (p.startsWith('/api/admin/') || p === '/api/reviews' || p === '/api/coupons' || p === '/api/sales') return send([]);
      send({ error: 'Not found' }, 404);
    });
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) startMock(Number(process.env.MOCK_PORT) || 5055).then(() => console.log('mock api ready'));
