// Only these product fields can be saved, and each one is checked. Anything else sent by a client (even an admin) is ignored.
const text = (v, max, name, { required = false } = {}) => {
  const s = String(v ?? '').trim();
  if (required && !s) throw new Error(`${name} is required`);
  if (s.length > max) throw new Error(`${name} is too long (max ${max} characters)`);
  return s;
};
const image = (v) => {
  const s = text(v, 500, 'Image');
  if (s && !/^(https:\/\/|\/)/.test(s)) throw new Error('Image must be an https link or a file in /public');
  return s;
};

export function cleanProduct(body = {}, { partial = false } = {}) {
  const out = {};
  const has = (k) => body[k] !== undefined;
  if (!partial || has('name')) out.name = text(body.name, 120, 'Name', { required: true });
  if (!partial || has('price')) {
    const price = Number(body.price);
    if (body.price === '' || body.price === null || !Number.isFinite(price) || price < 0 || price > 10_000_000) throw new Error('Price must be a number, 0 or more');
    out.price = Math.round(price);
  }
  if (has('categories')) {
    if (!Array.isArray(body.categories) || body.categories.length > 20) throw new Error('Categories must be a list (max 20)');
    out.categories = [...new Set(body.categories.map((c) => text(c, 60, 'Category')).filter(Boolean))];
  }
  if (has('description')) out.description = text(body.description, 5000, 'Description');
  if (has('image')) out.image = image(body.image);
  if (has('comparePrice')) {
    const c = body.comparePrice === '' || body.comparePrice === null ? undefined : Math.round(Number(body.comparePrice));
    if (c !== undefined && (!Number.isFinite(c) || c < 0 || c > 10_000_000)) throw new Error('Old price must be a number, 0 or more');
    out.comparePrice = c;
  }
  if (has('fabric')) out.fabric = text(body.fabric, 200, 'Fabric');
  if (has('care')) out.care = text(body.care, 500, 'Care instructions');
  if (has('highlights')) {
    const list = Array.isArray(body.highlights) ? body.highlights : String(body.highlights || '').split('\n');
    out.highlights = list.map((h) => text(h, 120, 'Highlight')).filter(Boolean).slice(0, 8);
  }
  if (has('sizeChart')) out.sizeChart = text(body.sizeChart, 2000, 'Size chart notes');
  if (has('variants')) {
    if (!Array.isArray(body.variants) || body.variants.length > 100) throw new Error('Sizes must be a list (max 100)');
    out.variants = body.variants.map((v) => {
      const stock = Number(v?.stock);
      if (!Number.isInteger(stock) || stock < 0 || stock > 100000) throw new Error('Stock must be a whole number, 0 or more');
      return { size: text(v.size, 40, 'Size', { required: true }), color: text(v.color, 40, 'Colour') || 'As shown', stock };
    });
  }
  return out;
}
