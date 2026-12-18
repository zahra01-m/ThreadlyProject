import { SITE } from '../lib/seo';

export default function robots() {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/cart', '/orders', '/login'] }], sitemap: `${SITE}/sitemap.xml` };
}
