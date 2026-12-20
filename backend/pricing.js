import { Sale } from './models.js';

// One place that works out the price a shopper SEES: the flash-sale price and the old ("was") price.
// shop.js uses the same rule when it charges, so the page and the order always agree.
const now = () => new Date();
export const activeSales = () => Sale.find({ startAt: { $lte: now() }, endAt: { $gte: now() } }).sort({ endAt: 1 }).lean();

export function priceFor(p, sales) {
  const hits = sales.filter((s) => s.products.some((id) => String(id) === String(p._id)));
  const best = hits.sort((a, b) => b.percent - a.percent)[0];
  const nowPrice = best ? Math.round(p.price * (1 - best.percent / 100)) : p.price;
  const wasPrice = best ? Math.max(p.price, p.comparePrice || 0) : (p.comparePrice > p.price ? p.comparePrice : null);
  return { nowPrice, wasPrice: wasPrice && wasPrice > nowPrice ? wasPrice : null,
    offPercent: wasPrice && wasPrice > nowPrice ? Math.round((1 - nowPrice / wasPrice) * 100) : 0,
    saleEndsAt: best ? best.endAt : undefined };
}

// Adds nowPrice / wasPrice / offPercent / saleEndsAt to one product or a list (documents or plain objects)
export async function applySales(input) {
  const list = Array.isArray(input) ? input : [input];
  const sales = await activeSales();
  const out = list.map((p) => { const o = p?.toObject ? p.toObject() : p; return { ...o, ...priceFor(o, sales) }; });
  return Array.isArray(input) ? out : out[0];
}

// For product cards: in-stock size/colour choices (for "Quick add") instead of the whole variants list
export const cardOptions = (p) => {
  const live = (p.variants || []).filter((v) => v.stock > 0);
  const { variants, ...rest } = p;
  return { ...rest, options: live.map((v) => ({ size: v.size, color: v.color })), soldOut: !live.length };
};
