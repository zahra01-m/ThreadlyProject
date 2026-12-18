import { Product } from './models.js';
import { askJSON, aiConfigured } from './ai.js';
import { CITIES, FREE_FROM } from './delivery.js';

// ---------- Why the old assistant said "busy" ----------
// It sent ALL products (up to 450, with descriptions) to Gemini on every message.
// That is a huge prompt, so it was slow and hit Google's free-tier limits.
// Now we first pick the ~24 best matching products ourselves and send only those.

// Words customers use (English, Urdu, Roman Urdu) -> store categories
const SYNONYMS = [
  [/wedding|shadi|shaadi|bridal|baraat|walima|mehndi|شادی/, ['Wedding Collection', 'Formal', 'Party Wear']],
  [/eid|عید/, ['Eid Collection']],
  [/winter|sardi|sardiyon|garam|warm|cold|سردی|گرم/, ['Winter Edit', 'Winter Collection', 'Sweaters', 'Hoodies', 'Shawls', 'Cardigans', 'Sweatshirts']],
  [/summer|garmi|lawn|light|cool|گرمی/, ['Summer Edit', 'Summer Collection']],
  [/party|dawat|function|dinner|پارٹی/, ['Party Wear', 'Formal']],
  [/formal|office|work|interview/, ['Formal', 'Smart Casual']],
  [/casual|daily|everyday|university|uni|college|روزمرہ/, ['Casual', 'Smart Casual']],
  [/kurta|kurti|kurtis|کرتا|کرتی/, ['Kurtis']],
  [/abaya|burqa|modest|hijab|عبایا/, ['Abayas', 'Modest Wear', 'Modest Suits', 'Long Dresses']],
  [/shawl|chadar|chaddar|شال/, ['Shawls']],
  [/dupatta|doppatta|دوپٹہ/, ['Dupattas']],
  [/jeans|denim/, ['Jeans']],
  [/trouser|pant|palazzo|shalwar|salwar|pajama/, ['Trousers', 'Bottoms']],
  [/frock|maxi|gown/, ['Frocks', 'Long Dresses']],
  [/hoodie/, ['Hoodies']], [/sweater|jersey/, ['Sweaters']], [/cardigan/, ['Cardigans']],
  [/top\b|tops|blouse/, ['Tops']], [/shirt/, ['Shirts']],
  [/unstitched|fabric|suit piece|kapra|کپڑا/, ['Unstitched', '2-Piece Unstitched', '3-Piece Unstitched']],
  [/stitched|ready|readymade/, ['Ready to Wear', '2-Piece Stitched', '3-Piece Stitched']],
  [/3.?piece|three piece/, ['3-Piece Stitched', '3-Piece Unstitched']],
  [/2.?piece|two piece/, ['2-Piece Stitched', '2-Piece Unstitched']],
  [/sale|discount|cheap|sasta|offer|سستا/, ['Sale']],
  [/new|latest|naya|نیا|trend/, ['Just In', 'Latest Arrivals', 'Trending Collection']],
  [/best.?seller|popular|famous|top rated/, ['Best Sellers']],
];
const STOP = new Set('a an the for to of in on with and or me my i is are want need looking look show some something any under below above over less more than please plz hai hain ka ki ke ko se mein me chahiye chahie dikhao dikhayen kuch koi aur ya wala wali liye lye budget price rs pkr'.split(' '));

export const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

// "under 5,000", "5000 se kam", "below 3k" -> { max: 5000 }; "above 8000" -> { min: 8000 }
export function parseBudget(text) {
  const t = String(text).toLowerCase().replace(/(\d),(\d{3})/g, '$1$2');
  const m = t.match(/\d+(?:\.\d+)?\s*k?\b/g);
  if (!m) return {};
  const nums = m.map((x) => { const n = parseFloat(x); return /k\s*$/.test(x) ? n * 1000 : n; }).filter((n) => n >= 300 && n <= 200000);
  if (!nums.length) return {};
  const n = Math.max(...nums);
  if (/above|over|more than|at least|zyada|se upar|se zyada/.test(t)) return { min: n };
  return { max: n }; // "under", "below", "se kam", "tak", "budget" or just a number
}

// Give every in-stock product a score for this message
export function rank(products, message) {
  const text = norm(message);
  const words = text.split(' ').filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
  const boosts = new Set();
  for (const [re, cats] of SYNONYMS) if (re.test(message.toLowerCase())) cats.forEach((c) => boosts.add(c));
  const { min, max } = parseBudget(message);
  return products.map((p) => {
    let score = 0;
    const name = norm(p.name), cats = (p.categories || []).map(norm), cols = norm((p.colors || []).join(' ')), desc = norm(p.description);
    for (const w of words) {
      if (name.includes(w)) score += 3;
      if (cols.includes(w)) score += 3;
      if (cats.some((c) => c.includes(w))) score += 2;
      else if (desc.includes(w)) score += 1;
    }
    for (const c of p.categories || []) if (boosts.has(c)) score += 3;
    if (max && p.price > max) score -= 100;
    if (min && p.price < min) score -= 100;
    if (score === 0 && (p.categories || []).includes('Best Sellers')) score += 0.2; // gentle default
    return { p, score };
  }).sort((a, b) => b.score - a.score || +new Date(b.p.createdAt || 0) - +new Date(a.p.createdAt || 0));
}

// ---------- catalog cache (one DB read per minute, not one per message) ----------
let cached = { time: 0, list: [] };
async function catalog() {
  if (Date.now() - cached.time < 60000 && cached.list.length) return cached.list;
  const rows = await Product.find({ 'variants.stock': { $gt: 0 } }).select('name categories price description image variants createdAt').lean();
  cached = {
    time: Date.now(),
    list: rows.map((p) => {
      const live = p.variants.filter((v) => v.stock > 0);
      return { ...p, colors: [...new Set(live.map((v) => v.color).filter(Boolean))], sizes: [...new Set(live.map((v) => v.size))] };
    }),
  };
  return cached.list;
}

// ---------- rate limit (old entries are cleaned so memory never grows) ----------
const hits = new Map();
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 60000)) hits.delete(k); }, 120000).unref();

const STORE_FACTS = `STORE FACTS: Payments: cash on delivery, debit/credit card, JazzCash/Easypaisa/bank transfer. Delivery across Pakistan in 2-7 days; fee PKR ${Math.min(...CITIES.map((c) => c.fee))}-${Math.max(...CITIES.map((c) => c.fee))} depending on city; free delivery when goods total is PKR ${FREE_FROM} or more. Customers earn loyalty points (1 point per PKR 100) and can use a first-order coupon. Pending orders can be cancelled from My Orders. If asked about returns/exchange or anything not listed here, say you are not sure and suggest contacting the store; never invent policies.`;

const SYSTEM = `You are "Threadly Stylist", the friendly shopping assistant of Threadly, an online women's clothing store in Pakistan. Prices are in PKR.
Rules:
- Reply in the SAME language and script the customer used (English, Urdu script, or Roman Urdu).
- Keep the reply short and warm: 1-3 sentences. No markdown, no lists.
- Recommend up to 3 products, ONLY from CATALOG, using their exact "id". Say why they fit (colour, occasion, price).
- If the request is vague (no occasion, budget or type), still suggest the closest items and ask ONE short follow-up question.
- If nothing in CATALOG fits, say so honestly and return an empty list. Never invent products, prices, sizes or colours.
- You can also answer simple store questions using STORE FACTS.
- Politely refuse anything unrelated to shopping at Threadly.
Return ONLY JSON: {"reply": string, "productIds": string[]}`;

export async function chat(req, res) {
  const recent = (hits.get(req.ip) || []).filter((t) => Date.now() - t < 60000);
  if (recent.length >= 20) return res.status(429).json({ error: 'You are sending messages very fast. Please wait a few seconds.' });
  hits.set(req.ip, [...recent, Date.now()]);

  const message = String(req.body.message || '').trim().slice(0, 300);
  if (!message) return res.status(400).json({ error: 'Type a message' });
  const history = (Array.isArray(req.body.history) ? req.body.history : []).slice(-6)
    .map((h) => ({ role: h.from === 'me' ? 'user' : 'model', text: String(h.text || '').slice(0, 300) }))
    .filter((h) => h.text);
  while (history.length && history[0].role !== 'user') history.shift(); // Gemini wants the first turn from the user

  let all;
  try { all = await catalog(); }
  catch (e) { console.error('Chat catalog:', e.message); return res.status(500).json({ error: 'Could not load products. Please try again.' }); }

  // Earlier customer messages stay in the match, so "show it in black" still knows what "it" is
  const context = [...history.filter((h) => h.role === 'user').map((h) => h.text), message].join(' ');
  const ranked = rank(all, context);
  const strong = ranked.filter((x) => x.score > 0.5);
  const candidates = ranked.slice(0, 24).map((x) => x.p);
  const toPublic = (p) => ({ _id: String(p._id), name: p.name, price: p.price, image: p.image, categories: p.categories, variants: p.variants.filter((v) => v.stock > 0) });

  // Local answer, used when the AI is unavailable: the customer still gets real products
  const local = (reply) => ({
    reply: reply || (strong.length
      ? 'Here are some pieces that match what you asked for. Tap a size to add it to your cart.'
      : 'I could not find an exact match, but these are popular right now. Try another colour, occasion or budget.'),
    products: (strong.length ? strong : ranked).slice(0, 3).map((x) => toPublic(x.p)), fallback: true,
  });
  if (!aiConfigured()) return res.json(local());

  const catalogText = JSON.stringify(candidates.map((p) => ({
    id: String(p._id), name: p.name, categories: (p.categories || []).slice(0, 3), price: p.price,
    colors: p.colors.slice(0, 4), sizes: p.sizes, about: String(p.description || '').slice(0, 70),
  })));

  try {
    const answer = await askJSON([
      ...history,
      { role: 'user', text: `${STORE_FACTS}\nCATALOG (only these products exist for this request): ${catalogText}\nCUSTOMER: ${message}` },
    ], { system: SYSTEM, timeout: 12000, total: 22000 });
    const ids = Array.isArray(answer.productIds) ? answer.productIds.map(String) : [];
    const picked = ids.map((id) => candidates.find((p) => String(p._id) === id)).filter(Boolean).slice(0, 3);
    res.json({ reply: String(answer.reply || '').slice(0, 600) || local().reply, products: picked.map(toPublic) });
  } catch (e) {
    console.error('AI chat error:', e.code || '', e.message);
    res.json(local()); // busy, slow or not set up: still helpful, never an error screen
  }
}
