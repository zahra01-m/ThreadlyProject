import { applySales, cardOptions } from './pricing.js';
import { Product, Order } from './models.js';
import { chartFor, suggest } from './sizecharts.js';
import { askJSON, aiMessage, checkAI } from './ai.js';

const hits = new Map();
function limit(req, res, next) {
  const recent = (hits.get(req.ip) || []).filter((t) => Date.now() - t < 60000);
  if (recent.length >= 10) return res.status(429).json({ error: 'Please wait a minute' });
  hits.set(req.ip, [...recent, Date.now()]);
  next();
}
const cache = new Map();

export function aiTools(app, { auth, admin, fail }) {
  app.get('/api/admin/ai-check', auth, admin, async (req, res) => res.json(await checkAI()));

  app.post('/api/ai/content', auth, admin, async (req, res) => {
    try {
      res.json(await askJSON(`Write clothing product content for Threadly (Pakistan). Do not invent fabric or features not in the keywords.
Return JSON {"title": string, "description": string, "tags": string[], "metaDescription": string}.
KEYWORDS: ${String(req.body.keywords).slice(0, 300)}`));
    } catch (e) { console.error(e.message); fail(res, 502, aiMessage(e)); }
  });

  app.post('/api/ai/marketing', auth, admin, async (req, res) => {
    try {
      res.json(await askJSON(`Brand: Threadly, tagline "Wear your story", friendly and honest voice.
Write 3 options of type "${String(req.body.type)}" about: ${String(req.body.topic).slice(0, 300)}.
Do not invent discounts or prices. Return JSON {"options": string[]}.`));
    } catch (e) { console.error(e.message); fail(res, 502, aiMessage(e)); }
  });

  app.post('/api/ai/size', limit, async (req, res) => {
    const height = Number(req.body.height), weight = Number(req.body.weight);
    if (!(height > 50 && height < 250 && weight > 10 && weight < 250)) return fail(res, 400, 'Enter height in cm and weight in kg');
    const fit = ['slim', 'loose'].includes(req.body.fit) ? req.body.fit : 'regular';
    try {
      const p = await Product.findById(req.body.productId);
      const rows = p && chartFor(p);
      if (!rows) return fail(res, 400, 'This item has no sizes to choose from');
      const base = suggest(rows, height, weight, fit); // calculated from the chart, used if the AI is busy
      let answer = base;
      try {
        const a = await askJSON(`Women's clothing size advice. Size chart: ${JSON.stringify(rows)}.${p.sizeChart ? ' Store notes: ' + p.sizeChart : ''}
Height ${height} cm, weight ${weight} kg, preferred fit ${fit}. The calculated best size is ${base.size}.
Return JSON {"size": string, "reason": string}. The size must come from the chart. The reason is one friendly sentence.`);
        if (rows.some((r) => r.size === a.size)) answer = { size: a.size, reason: String(a.reason) };
      } catch (e) { console.error('AI size:', e.message); }
      res.json(answer);
    } catch (e) { fail(res, 400, 'Could not suggest a size'); }
  });

  app.get('/api/products/:id/recommendations', limit, async (req, res) => {
    const saved = cache.get(req.params.id);
    if (saved && Date.now() - saved.time < 3600000) return res.json((await applySales(saved.list)).map(cardOptions));
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p) return res.json([]);
    const orders = await Order.find({ 'items.product': p._id }).limit(50);
    const together = orders.flatMap((o) => o.items.map((i) => i.product));
    const found = await Product.find({ _id: { $ne: p._id }, 'variants.stock': { $gt: 0 },
      $or: [{ categories: { $in: p.categories } }, { _id: { $in: together } }] }).limit(12);
    let list = found.slice(0, 4);
    try {
      const a = await askJSON(`A shopper views "${p.name}". Rank the best 4 to show with it.
ITEMS: ${JSON.stringify(found.map((x) => ({ id: x.id, name: x.name, price: x.price })))}
Return JSON {"ids": string[]}.`);
      const ranked = [...new Set(a.ids)].map((id) => found.find((x) => x.id === id)).filter(Boolean).slice(0, 4);
      if (ranked.length) { list = ranked; cache.set(req.params.id, { time: Date.now(), list }); }
    } catch (e) { console.error(e.message); } // fall back to the unranked list
    res.json((await applySales(list)).map(cardOptions));
  });
}
