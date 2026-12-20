'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { link } from '../lib/categories';
import Pic from './pic';
import Stars from './stars';
import ProductCard from './product-card';

// Category cards with a real dress picture (pictures from /public/products)
const TILES = [
  ['2-Piece Stitched', '/products/p01.jpg'], ['3-Piece Unstitched', '/products/39_Summer_Edit_01.jpg'],
  ['Abayas', '/products/33_Abayas_05.jpg'], ['Eid Collection', '/products/37_Eid_Collection_02.jpg'],
  ['Wedding Collection', '/products/16_Wedding_Collection_01.jpg'], ['Winter Edit', '/products/38_Winter_Edit_01.jpg'],
];
export function Tiles() {
  const { t } = useTranslation();
  return (
    <div className="tiles">
      {TILES.map(([c, img]) => (
        <Link key={c} href={link(c)}>
          <Pic className="tile-img" src={img} alt="" width={400} height={500} sizes="(max-width: 700px) 50vw, 25vw" />
          <span>{t(c)}</span>
        </Link>))}
    </div>
  );
}

const PERKS = [['💵', 'Cash on delivery', 'Pay when it arrives'], ['💳', 'Secure card payment', 'Visa and Mastercard'], ['🚚', 'Delivery in 2-7 days', 'All over Pakistan'], ['📦', 'Track every order', 'From packing to your door']];
export function Perks() {
  const { t } = useTranslation();
  return <div className="perks3">{PERKS.map(([i, a, b]) => <div key={a}><span aria-hidden="true">{i}</span><b>{t(a)}</b><small>{t(b)}</small></div>)}</div>;
}

export function Collage() {
  return (
    <div className="collage" aria-hidden="true">
      <Pic src="/products/16_Wedding_Collection_01.jpg" alt="" width={300} height={450} eager sizes="200px" />
      <Pic src="/products/p10.jpg" alt="" width={300} height={450} eager sizes="200px" />
      <Pic src="/products/15_Party_Wear_03.jpg" alt="" width={300} height={600} sizes="200px" />
    </div>
  );
}

export function BestSellers() {
  const { t } = useTranslation();
  const [list, setList] = useState([]);
  useEffect(() => { api(`/api/products?${new URLSearchParams({ category: 'Best Sellers', limit: 8 })}`).then(setList).catch(() => {}); }, []);
  if (!list.length) return null;
  return (<>
    <div className="sec-head"><h2>{t('Best Sellers')}</h2><Link href={link('Best Sellers')}>{t('View all')} →</Link></div>
    <div className="hscroll">{list.map((p) => <ProductCard key={p._id} p={p} />)}</div>
  </>);
}

export function Testimonials() {
  const { t } = useTranslation();
  const [list, setList] = useState([]);
  useEffect(() => { api('/api/reviews/featured').then(setList).catch(() => {}); }, []);
  if (list.length < 3) return null;
  return (<>
    <div className="sec-head"><h2>{t('What customers say')}</h2></div>
    <div className="quotes">{list.slice(0, 3).map((r) => (
      <blockquote className="card" key={r._id}>
        <Stars value={r.rating} size="1.1rem" />
        <p>“{r.text}”</p>
        <footer><b>{r.name}</b> · <span className="verified">✓ {t('Verified purchase')}</span>
          {r.productName && <Link href={`/product/${r.product}`} className="quote-prod">{r.productName}</Link>}</footer>
      </blockquote>))}</div>
  </>);
}
