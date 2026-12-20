'use client';
import Pic from '../../pic';
import Price from '../../price';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../../../lib/api';
import { addItem, money } from '../../../lib/cart';
import { link } from '../../../lib/categories';
import { toast } from '../../../lib/toast';
import { SizeGuide, More } from './extras';
import { WishlistButton, Reviews } from './social';
import Stars from '../../stars';
import ProductCard from '../../product-card';
import { useRatings } from '../../../lib/ratings';
import { usePolicy } from '../../../lib/policy';

const KEY = 'recent';
const readRecent = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

// Counts down to the end of a flash sale
function Countdown({ endsAt }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  if (now === null) return null;
  const left = Math.floor((new Date(endsAt) - now) / 1000);
  if (left <= 0) return null;
  const d = Math.floor(left / 86400), h = Math.floor(left / 3600) % 24, m = Math.floor(left / 60) % 60, s = left % 60;
  return <div className="flash">⚡ {t('Flash sale ends in')} <b>{d > 0 ? `${d}d ` : ''}{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</b></div>;
}

// Delivery cost and dates for the shopper's city
function Delivery({ total }) {
  const { t } = useTranslation();
  const [cfg, setCfg] = useState(null);
  const [city, setCity] = useState('');
  useEffect(() => {
    api('/api/config').then(setCfg).catch(() => {});
    try { setCity(localStorage.getItem('city') || ''); } catch {}
  }, []);
  if (!cfg) return null;
  const c = cfg.cities.find((x) => x.name === city);
  const [a, b] = c ? (c.days.match(/\d+/g) || []).map(Number) : [];
  const fmt = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const fee = c ? (total >= cfg.freeFrom ? 0 : c.fee) : null;
  return (<>
    <label className="lbl">{t('Delivery to')}
      <select value={city} onChange={(e) => { setCity(e.target.value); try { localStorage.setItem('city', e.target.value); } catch {} }}>
        <option value="">{t('Choose your city')}</option>{cfg.cities.map((x) => <option key={x.name} value={x.name}>{x.name}</option>)}
      </select></label>
    {c && <p className="eta">🚚 {t('Arrives')} <b>{fmt(a)} – {fmt(b || a)}</b> · {fee === 0 ? <b className="okmsg">{t('Free delivery')}</b> : <>{t('Delivery')} PKR {fee}</>}</p>}
    {total < cfg.freeFrom
      ? <div className="freebar"><div style={{ width: `${Math.min(100, (100 * total) / cfg.freeFrom)}%` }} /><small>{t('Add PKR {{n}} more for free delivery', { n: money(cfg.freeFrom - total) })}</small></div>
      : <p className="okmsg">✓ {t('This order gets free delivery')}</p>}
    <p className="pay-icons">{cfg.methods.includes('cod') && <span>💵 {t('Cash on delivery')}</span>}{cfg.methods.includes('card') && <span>💳 {t('Card')}</span>}{cfg.methods.includes('wallet') && <span>📱 JazzCash / Easypaisa</span>}</p>
  </>);
}

export default function ProductPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useParams();
  const pid = String(id).slice(-24);
  const [p, setP] = useState(null);
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState('');
  const [zoom, setZoom] = useState(false);
  const [recent, setRecent] = useState([]);
  const [sticky, setSticky] = useState(false);
  const buyRef = useRef(null);
  const rating = useRatings()[pid];
  const { days } = usePolicy();

  useEffect(() => {
    setP(null); setQty(1);
    api(`/api/products/${pid}`).then((d) => {
      setP(d);
      const first = d.variants.find((v) => v.stock > 0) || d.variants[0];
      setColor(first?.color || ''); setSize(first?.size || '');
      const mine = { _id: d._id, name: d.name, image: d.image, price: d.price, nowPrice: d.nowPrice, wasPrice: d.wasPrice, offPercent: d.offPercent, categories: d.categories };
      const list = readRecent().filter((x) => x._id !== d._id);
      setRecent(list.slice(0, 8));
      try { localStorage.setItem(KEY, JSON.stringify([mine, ...list].slice(0, 9))); } catch {}
    }).catch((e) => setMsg(e.message));
    window.scrollTo({ top: 0 });
  }, [pid]);
  useEffect(() => { // show the bottom "Add to cart" bar on phones once the real button scrolls away
    if (!buyRef.current || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setSticky(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(buyRef.current);
    return () => io.disconnect();
  }, [p]);

  const colors = useMemo(() => [...new Set((p?.variants || []).map((v) => v.color))], [p]);
  const sizes = useMemo(() => (p?.variants || []).filter((v) => v.color === color), [p, color]);
  if (!p) return <div className="detail"><div className="skeleton" /><div className="skeleton" style={{ aspectRatio: '3 / 4' }} /><p>{msg || t('Loading...')}</p></div>;
  const v = p.variants.find((x) => x.color === color && x.size === size);
  const now = p.nowPrice ?? p.price;
  const manyColors = colors.length > 1 && !(colors.length === 1 && colors[0] === 'As shown');
  const cat = p.categories?.[0];
  const totalStock = p.variants.reduce((s, x) => s + x.stock, 0);
  const url = typeof window !== 'undefined' ? window.location.href : '';

  const pickColor = (c) => { setColor(c); const first = p.variants.find((x) => x.color === c && x.stock > 0) || p.variants.find((x) => x.color === c); setSize(first?.size || ''); setQty(1); };
  const add = () => { if (!v?.stock) return; addItem(p, v, qty); toast(`${t('Added to cart')} (${qty})`); };
  const buyNow = () => { if (!v?.stock) return; addItem(p, v, qty); router.push('/cart'); };
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast(t('Link copied')); } catch { toast(url); } };
  const care = p.care || t('Dry clean is best for embroidered pieces. Otherwise wash gently by hand, in cold water, with a mild detergent. Iron on low heat.');

  return (<>
    <div className="crumbs" aria-label="Breadcrumb"><Link href="/">{t('Home')}</Link> › {cat && <><Link href={link(cat)}>{t(cat)}</Link> › </>}<span>{p.name}</span></div>
    <div className="detail">
      <div className="gallery">
        <div className={`zoomable ${zoom ? 'on' : ''}`} onClick={() => setZoom(true)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setZoom(true)} aria-label={t('Zoom picture')}
          onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`); e.currentTarget.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`); }}>
          {p.offPercent > 0 && <span className="badge sale">-{p.offPercent}%</span>}
          {p.image ? <Pic className="thumb" src={p.image} alt={p.name} width={900} height={1350} eager sizes="(max-width: 900px) 100vw, 600px" quality={75} cloudWidth={900} /> : <div className="thumb">{p.name[0]}</div>}
          <span className="zoomhint">🔍 {t('Tap to zoom')}</span>
        </div>
      </div>
      <div className="buy">
        <small>{t(cat || '')}</small>
        <h1>{p.name}</h1>
        {rating && <a href="#reviews" className="card-rating"><Stars value={rating.avg} size="1.1rem" /> <small>{rating.avg} · {rating.count} {t(rating.count === 1 ? 'review' : 'reviews')}</small></a>}
        <div className="pricerow"><Price p={p} big />{p.wasPrice ? <span className="save">{t('You save')} PKR {money(p.wasPrice - now)}</span> : null}</div>
        {p.saleEndsAt && <Countdown endsAt={p.saleEndsAt} />}
        {p.description && <p className="lead">{p.description}</p>}
        {p.highlights?.length > 0 && <ul className="ticks">{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}

        {manyColors && <>
          <h3>{t('Colour')}: <span className="sel">{color}</span></h3>
          <div className="chips">{colors.map((c) => {
            const any = p.variants.some((x) => x.color === c && x.stock > 0);
            return <button key={c} className={`chip ${c === color ? 'on' : ''}`} disabled={!any} onClick={() => pickColor(c)}>{c}</button>;
          })}</div></>}
        <h3>{t('Size')}: <span className="sel">{t(size)}</span></h3>
        <div className="chips">{sizes.map((x) => (
          <button key={x._id || x.size} className={`chip ${x.size === size ? 'on' : ''}`} disabled={!x.stock} onClick={() => { setSize(x.size); setQty(1); }}>{t(x.size)}</button>))}</div>
        <p className={`stock ${!v?.stock ? 'out' : v.stock <= 3 ? 'low' : ''}`}>{!v?.stock ? t('Out of stock') : v.stock <= 3 ? `🔥 ${t('Only {{n}} left', { n: v.stock })}` : `✓ ${t('In stock')}`}</p>

        <div className="row buyrow" ref={buyRef}>
          <div className="qty" aria-label={t('Quantity')}>
            <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="-" disabled={qty <= 1}>−</button><b>{qty}</b>
            <button onClick={() => setQty(Math.min(v?.stock || 1, 10, qty + 1))} aria-label="+" disabled={!v || qty >= Math.min(v.stock, 10)}>+</button>
          </div>
          <button className="big" onClick={add} disabled={!v?.stock}>{t('Add to cart')}</button>
          <WishlistButton product={p} />
        </div>
        <button className="ghost buynow" onClick={buyNow} disabled={!v?.stock}>⚡ {t('Buy it now')}</button>
        <p className="errmsg">{msg}</p>

        <div className="share">{t('Share')}:
          <a className="btn ghostbtn" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${p.name} - PKR ${now} ${url}`)}`}>WhatsApp</a>
          <button className="ghost" onClick={copy}>{t('Copy link')}</button></div>

        <div className="acc">
          <details open><summary>{t('Product details')}</summary>
            <table className="specs"><tbody>
              {cat && <tr><th>{t('Category')}</th><td>{t(cat)}</td></tr>}
              {p.fabric && <tr><th>{t('Fabric')}</th><td>{p.fabric}</td></tr>}
              <tr><th>{t('Available sizes')}</th><td>{[...new Set(p.variants.filter((x) => x.stock > 0).map((x) => x.size))].map((s) => t(s)).join(', ') || t('Out of stock')}</td></tr>
              {manyColors && <tr><th>{t('Colours')}</th><td>{colors.join(', ')}</td></tr>}
              <tr><th>{t('Product code')}</th><td>TH-{String(p._id).slice(-6).toUpperCase()}</td></tr>
              <tr><th>{t('Availability')}</th><td>{totalStock > 0 ? t('In stock') : t('Out of stock')}</td></tr>
            </tbody></table></details>
          <details><summary>{t('Care instructions')}</summary><p>{care}</p></details>
          <details><summary>{t('Delivery and payment')}</summary><Delivery total={now * qty} /></details>
          <details><summary>{t('Returns and exchanges')}</summary>
            <p>{t('You can return or exchange an item within {{n}} days of delivery.', { n: days })} <Link href="/returns">{t('Read the full policy')}</Link></p></details>
        </div>
      </div>
    </div>

    <SizeGuide product={p} />
    <Reviews product={p} />
    <More product={p} />
    {recent.length > 0 && <>
      <div className="sec-head"><h2>{t('Recently viewed')}</h2></div>
      <div className="hscroll">{recent.map((r) => <ProductCard key={r._id} p={r} />)}</div></>}

    {sticky && v?.stock > 0 && <div className="stickybar rise"><div><b>PKR {money(now * qty)}</b><small>{p.name} · {t(size)}</small></div><button className="big" onClick={add}>{t('Add to cart')}</button></div>}
    {zoom && <div className="lightbox" onClick={() => setZoom(false)} role="dialog" aria-modal="true"><img src={p.image} alt={p.name} /><button aria-label="Close">✕</button></div>}
  </>);
}
