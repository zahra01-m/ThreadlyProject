'use client';
import { useTranslation } from 'react-i18next';
import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '../lib/api';
import Banners from './banners';
import ProductCard from './product-card';
import { Tiles, Perks, Collage, BestSellers, Testimonials } from './home-extras';

const PAGE = 24; // products loaded at a time: the first screen appears quickly instead of waiting for the whole catalogue
const EMPTY = { q: '', size: '', max: '', sort: '' };

function Shop() {
  const { t } = useTranslation();
  const category = useSearchParams().get('category') || '';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);       // loading the next page
  const [hasMore, setHasMore] = useState(false);
  const [f, setF] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY); // filters after a short pause, so we do not search on every key press
  const [error, setError] = useState('');
  const run = useRef(0);

  useEffect(() => { const id = setTimeout(() => setApplied(f), 350); return () => clearTimeout(id); }, [f]);
  const query = (skip) => `/api/products?${new URLSearchParams({ ...applied, category, limit: PAGE, skip })}`;
  useEffect(() => {
    const me = ++run.current;
    setLoading(true);
    api(query(0))
      .then((d) => { if (me !== run.current) return; setItems(d); setHasMore(d.length === PAGE); setError(''); })
      .catch((e) => me === run.current && setError(e.message))
      .finally(() => me === run.current && setLoading(false));
  }, [applied, category]);
  async function loadMore() {
    setMore(true);
    try {
      const d = await api(query(items.length));
      setItems((old) => { const seen = new Set(old.map((p) => p._id)); return [...old, ...d.filter((p) => !seen.has(p._id))]; });
      setHasMore(d.length === PAGE);
    } catch (e) { setError(e.message); }
    setMore(false);
  }
  const field = (name) => ({ value: f[name], onChange: (e) => setF({ ...f, [name]: e.target.value }) });
  const filtered = Object.values(f).some(Boolean);
  return (<>
    {!category && <>
      <Banners />
      <section className="hero">
        <div>
          <small>{t("WOMEN'S COLLECTION")}</small>
          <h1>{t('Wear your')} <em>{t('story.')}</em></h1>
          <p>{t('Stitched, unstitched and modest wear, delivered to your door.')}</p>
          <a className="btn" href="#shop">{t('Shop now')}</a>{' '}
          <Link className="btn ghostbtn" href="/chat">✨ {t('Ask the AI Stylist')}</Link>
        </div>
        <Collage />
      </section>
      <Perks />
      <Tiles />
      <BestSellers />
      <Testimonials />
    </>}
    <h2 id="shop">{t(category || 'All Products')}</h2>
    {category && <p><Link href="/">← {t('All Products')}</Link></p>}
    <div className="filters">
      <input placeholder={t('Search')} aria-label={t('Search')} {...field('q')} />
      <select aria-label={t('Size')} {...field('size')}>
        <option value="">{t('All sizes')}</option><option>S</option><option>M</option><option>L</option><option>XL</option><option value="Unstitched">{t('Unstitched')}</option><option value="Free">{t('Free')}</option>
      </select>
      <input type="number" min="0" placeholder={t('Max price')} aria-label={t('Max price')} {...field('max')} />
      <select aria-label={t('Sort')} {...field('sort')}>
        <option value="">{t('Newest')}</option><option value="low">{t('Price: low to high')}</option><option value="high">{t('Price: high to low')}</option>
      </select>
      {filtered && <button className="ghost" onClick={() => setF(EMPTY)}>{t('Clear filters')}</button>}
    </div>
    {error && <p className="errmsg" role="alert">{error}</p>}
    {!error && !loading && !items.length && <div className="empty"><div className="emoji">🔍</div><p>{t('No products found')}</p></div>}
    <div className="grid">
      {loading && Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" />)}
      {!loading && items.map((p, i) => <ProductCard key={p._id} p={p} priority={i < 4} />)}
    </div>
    {!loading && hasMore && <p style={{ textAlign: 'center' }}><button className="big" onClick={loadMore} disabled={more}>{more ? t('Please wait...') : t('Load more')}</button></p>}
  </>);
}
export default function Home() {
  return <Suspense><Shop /></Suspense>;
}
