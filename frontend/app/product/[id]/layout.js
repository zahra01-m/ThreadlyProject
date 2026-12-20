import { API, SITE, json } from '../../../lib/seo';

async function getProduct(param) {
  try {
    const r = await fetch(`${API}/api/products/${String(param).slice(-24)}`, { next: { revalidate: 300 } });
    return r.ok ? r.json() : null;
  } catch { return null; }
}
const absolute = (u) => (u?.startsWith('/') ? SITE + u : u);

export async function generateMetadata({ params }) {
  const { id } = await params;
  const p = await getProduct(id);
  if (!p) return {};
  const description = `${p.description || p.name} Cash on delivery across Pakistan.`.slice(0, 160);
  return { title: `${p.name} (PKR ${p.nowPrice ?? p.price})`, description, alternates: { canonical: `/product/${id}` },
    openGraph: { title: p.name, description, images: p.image ? [absolute(p.image)] : [] } };
}

export default async function ProductLayout({ children, params }) {
  const { id } = await params;
  const p = await getProduct(id);
  const ld = p && { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description,
    image: p.image ? [absolute(p.image)] : undefined,
    offers: { '@type': 'Offer', price: p.nowPrice ?? p.price, priceCurrency: 'PKR',
      availability: p.variants?.some((v) => v.stock > 0) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } };
  return (<>
    {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(ld) }} />}
    {children}
  </>);
}
