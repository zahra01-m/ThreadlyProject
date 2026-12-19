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
const state = { logins: [] };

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
      if (p === '/api/login' && req.method === 'POST') {
        state.logins.push(body.email);
        if (body.email === 'zahra@example.com' && body.password === 'password123') {
          const b64 = (d) => Buffer.from(JSON.stringify(d)).toString('base64url');
          return send({ token: `${b64({ alg: 'HS256' })}.${b64({ id: '1', role: 'customer', exp: 4102444800 })}.x`, name: 'Zahra', role: 'customer' });
        }
        return send({ error: 'Wrong email or password' }, 401);
      }
      if (p === '/api/products') return send(prods);
      if (p.startsWith('/api/products/') && p.endsWith('/reviews')) return send([]);
      if (p.startsWith('/api/products/') && p.endsWith('/recommendations')) return send([]);
      if (p.startsWith('/api/products/')) { const x = prods.find((q) => q._id === p.split('/').pop()); return x ? send({ ...x, sizeChartRows: null }) : send({ error: 'Product not found' }, 404); }
      if (p === '/api/ratings') return send({});
      if (p === '/api/sale') return send(null);
      if (p === '/api/banners') return send([]);
      if (p === '/api/config') return send({ cities: [{ name: 'Lahore', fee: 250, days: '2-4 days' }, { name: 'Other city', fee: 450, days: '4-7 days' }], freeFrom: 5000, methods: ['cod', 'card'], wallet: {}, cardMode: 'demo', holdMinutes: 60 });
      if (p === '/api/me') return send({ name: 'Zahra Mushtaq', email: 'zahra@example.com', points: 240, referralCode: 'THAB7K2', referred: 3, rewarded: 1, reward: 100, minOrder: 1000 });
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
      if (p.startsWith('/api/admin/') || p === '/api/reviews' || p === '/api/coupons' || p === '/api/sales') return send([]);
      send({ error: 'Not found' }, 404);
    });
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) startMock(Number(process.env.MOCK_PORT) || 5055).then(() => console.log('mock api ready'));
