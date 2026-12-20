'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { addItem } from '../lib/cart';
import { productPath } from '../lib/seo';
import { toast } from '../lib/toast';
import Pic from './pic';
import Price from './price';
import { useRatings } from '../lib/ratings';
import Stars from './stars';

export default function ProductCard({ p, saved = false, onUnsave, priority = false }) {
  const { t } = useTranslation();
  const [on, setOn] = useState(saved);
  const [open, setOpen] = useState(false); // size choices of "Quick add"
  const c = p.categories || [];
  const rating = useRatings()[p._id];
  const badge = p.soldOut ? 'Sold out' : p.offPercent ? `-${p.offPercent}%` : c.includes('Just In') ? 'New' : c.includes('Best Sellers') ? 'Best seller' : '';
  const sizes = [...new Map((p.options || []).map((o) => [o.size, o])).values()]; // one choice per size
  async function heart() {
    try {
      const r = await api(`/api/wishlist/${p._id}`, 'POST');
      setOn(r.saved);
      toast(r.saved ? t('Saved to wishlist') : t('Removed from wishlist'));
      if (!r.saved) onUnsave?.(p._id);
    } catch (e) { toast(e.message === 'Please log in' ? t('Please log in to use the wishlist') : e.message); }
  }
  function add(o) { addItem(p, o); setOpen(false); toast(`${t('Added to cart')}: ${p.name} (${o.size})`); }
  function quick() {
    if (sizes.length === 1) add(sizes[0]);
    else setOpen((x) => !x);
  }
  return (
    <div className={`card product ${p.soldOut ? 'soldout' : ''}`}>
      <Link href={productPath(p)}>
        <div className="imgwrap">
          {badge && <span className={`badge ${p.offPercent && !p.soldOut ? 'sale' : ''}`}>{p.soldOut ? t('Sold out') : badge.startsWith('-') ? badge : t(badge)}</span>}
          {p.image
            ? <Pic className="thumb" src={p.image} alt={p.name} width={400} height={600} eager={priority} cloudWidth={600} />
            : <div className="thumb">{p.name[0]}</div>}
        </div>
        <div className="info"><small>{t(c[0] || '')}</small><h3>{p.name}</h3><Price p={p} />
          {rating && <div className="card-rating"><Stars value={rating.avg} size=".9rem" /> <small>{rating.avg} ({rating.count})</small></div>}</div>
      </Link>
      <button className={`heart ${on ? 'on' : ''}`} onClick={heart} aria-label={t('Wishlist')} aria-pressed={on}>{on ? '♥' : '♡'}</button>
      {sizes.length > 0 && <div className="quick">
        {open
          ? <div className="quick-sizes rise" role="group" aria-label={t('Choose a size')}>{sizes.map((o) => <button key={o.size} className="chip" onClick={() => add(o)}>{t(o.size)}</button>)}</div>
          : <button className="ghost quick-btn" onClick={quick}>+ {t('Quick add')}</button>}
      </div>}
    </div>
  );
}
