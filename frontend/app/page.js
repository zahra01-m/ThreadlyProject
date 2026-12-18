'use client';
import { productPath } from '../lib/seo';
import { useTranslation } from 'react-i18next';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '../lib/api';
import { link } from '../lib/categories';
import Banners from './banners';
import ProductCard from './product-card';

function Shop() {
  const { t } = useTranslation();
  const category = useSearchParams().get('category') || '';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [f, setF] = useState({ q: '', size: '', max: '', sort: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    setLoading(true);
    api(`/api/products?${new URLSearchParams({ ...f, category })}`)
      .then((d) => { setItems(d); setError(''); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [f, category]);
  const field = (name) => ({ value: f[name], onChange: (e) => setF({ ...f, [name]: e.target.value }) });
  return (<>
    {!category && <>
      <Banners />
      <section className="hero">
        <div>
          <small>{t("WOMEN'S COLLECTION")}</small>
          <h1>{t('Wear your')} <em>{t('story.')}</em></h1>
          <p>{t('Stitched, unstitched and modest wear, delivered to your door.')}</p>
          <a className="btn" href="#shop">{t('Shop now')}</a>
        </div>
        <img src="/mark.png" alt="Threadly logo" />
      </section>
      <div className="tiles">
        {['2-Piece Stitched', '3-Piece Unstitched', 'Abayas', 'Eid Collection'].map((c) =>
          <Link key={c} href={link(c)}>{t(c)}</Link>)}
      </div>
    </>}
    <h2 id="shop">{t(category || 'All Products')}</h2>
    <div className="filters">
      <input placeholder={t('Search')} {...field('q')} />
      <select {...field('size')}>
        <option value="">{t('All sizes')}</option><option>S</option><option>M</option><option>L</option><option>XL</option><option value="Unstitched">{t('Unstitched')}</option><option value="Free">{t('Free')}</option>
      </select>
      <input type="number" min="0" placeholder={t('Max price')} {...field('max')} />
      <select {...field('sort')}>
        <option value="">{t('Newest')}</option><option value="low">{t('Price: low to high')}</option><option value="high">{t('Price: high to low')}</option>
      </select>
    </div>
    <p>{error || (!loading && !items.length && t('No products found'))}</p>
    <div className="grid">
      {loading && Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" />)}
      {!loading && items.map((p, i) => <ProductCard key={`${p._id}-${i}`} p={p} />)}
    </div>
  </>);
}
export default function Home() {
  return <Suspense><Shop /></Suspense>;
}
