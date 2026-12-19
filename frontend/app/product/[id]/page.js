'use client';
import Pic from '../../pic';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api, getCart, saveCart } from '../../../lib/api';
import { track } from '../../../lib/track';
import { toast } from '../../../lib/toast';
import { SizeGuide, More } from './extras';
import { WishlistButton, Reviews } from './social';
import Stars from '../../stars';
import { useRatings } from '../../../lib/ratings';
import { usePolicy } from '../../../lib/policy';

export default function ProductPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [sel, setSel] = useState(0);
  const [msg, setMsg] = useState('');
  const rating = useRatings()[String(id).slice(-24)];
  const { days } = usePolicy();
  useEffect(() => {
    api(`/api/products/${String(id).slice(-24)}`)
      .then((d) => { setP(d); setSel(Math.max(0, d.variants.findIndex((v) => v.stock > 0))); })
      .catch((e) => setMsg(e.message));
  }, [id]);
  if (!p) return <p>{msg || t('Loading...')}</p>;
  const v = p.variants[sel];
  const manyColors = new Set(p.variants.map((x) => x.color)).size > 1;
  function add() {
    const cart = getCart();
    const old = cart.find((i) => i.product === p._id && i.size === v.size && i.color === v.color);
    if (old) old.qty += 1;
    else cart.push({ product: p._id, name: p.name, price: p.price, image: p.image, size: v.size, color: v.color, qty: 1 });
    saveCart(cart);
    track('add_to_cart', { id: p._id, name: p.name, value: p.price });
    toast(t('Added to cart'));
  }
  return (<>
    <div className="detail">
      <div className="gallery">
        {p.image ? <Pic className="thumb" src={p.image} alt={p.name} width={900} height={1350} eager sizes="(max-width: 900px) 100vw, 600px" quality={75} cloudWidth={900} /> : <div className="thumb">{p.name[0]}</div>}
      </div>
      <div className="buy">
        <small>{t(p.categories?.[0] || '')}</small>
        <h1>{p.name}</h1>
        {rating && <a href="#reviews" className="card-rating"><Stars value={rating.avg} size="1.1rem" /> <small>{rating.avg} · {rating.count} {t(rating.count === 1 ? 'review' : 'reviews')}</small></a>}
        <p className="price">PKR {p.price}</p>
        <p>{p.description}</p>
        <h3>{t('Size')}</h3>
        <div className="chips">{p.variants.map((x, n) => (
          <button key={x._id || n} className={`chip ${n === sel ? 'on' : ''}`} disabled={!x.stock} onClick={() => setSel(n)}>
            {t(x.size)}{manyColors && ` / ${x.color}`}</button>
        ))}</div>
        <p>{!v?.stock ? t('Out of stock') : v.stock <= 3 ? t('Only {{n}} left', { n: v.stock }) : t('In stock')}</p>
        <div className="row">
          <button className="big" onClick={add} disabled={!v?.stock}>{t('Add to cart')}</button>
          <WishlistButton product={p} />
        </div>
        <p>{msg}</p>
        <div className="perks2"><span>✓ {t('Cash on delivery')}</span><span>✓ {t('Delivery in 2-7 days')}</span><span>✓ {t('Track every order')}</span>
          <span>✓ <Link href="/returns">{days}-{t('day easy returns')}</Link></span></div>
      </div>
    </div>
    <SizeGuide product={p} />
    <Reviews product={p} />
    <More product={p} />
  </>);
}
