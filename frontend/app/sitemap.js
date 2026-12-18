import { API, SITE, productPath } from '../lib/seo';
import { menu } from '../lib/categories';

const get = async (path) => {
  try { const r = await fetch(API + path, { next: { revalidate: 3600 } }); return r.ok ? r.json() : []; } catch { return []; }
};

export default async function sitemap() {
  const [products, posts] = await Promise.all([get('/api/products'), get('/api/posts')]);
  const cats = [...new Set(menu.flatMap(([, list]) => list))];
  return [
    { url: SITE }, { url: `${SITE}/blog` },
    ...cats.map((c) => ({ url: `${SITE}/?category=${encodeURIComponent(c)}` })),
    ...products.map((p) => ({ url: SITE + productPath(p), lastModified: p.updatedAt })),
    ...posts.map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
