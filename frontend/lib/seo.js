// Product links look like /product/rose-lawn-suit-<24 character id>
export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
export const productPath = (p) => `/product/${slugify(p.name) ? slugify(p.name) + '-' : ''}${p._id}`;
export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
export const json = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
