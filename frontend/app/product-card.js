'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { productPath } from '../lib/seo';
import { toast } from '../lib/toast';
import { opt } from '../lib/img';
import { useRatings } from '../lib/ratings';
import Stars from './stars';

export default function ProductCard({ p, saved = false, onUnsave, priority = false }) {
  const { t } = useTranslation();
  const [on, setOn] = useState(saved);
  const c = p.categories || [];
  const rating = useRatings()[p._id];
  const badge = c.includes('Sale') ? 'Sale' : c.includes('Just In') ? 'New' : c.includes('Best Sellers') ? 'Best seller' : '';
  async function heart() {
    try {
      const r = await api(`/api/wishlist/${p._id}`, 'POST');
      setOn(r.saved);
      toast(r.saved ? t('Saved to wishlist') : t('Removed from wishlist'));
      if (!r.saved) onUnsave?.(p._id);
    } catch (e) { toast(e.message === 'Please log in' ? t('Please log in to use the wishlist') : e.message); }
  }
  return (
    <div className="card product">
      <Link href={productPath(p)}>
        <div className="imgwrap">
          {badge && <span className="badge">{t(badge)}</span>}
          {p.image
            ? <img className="thumb" src={opt(p.image, 600)} alt={p.name} width="400" height="600" decoding="async"
                loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} />
            : <div className="thumb">{p.name[0]}</div>}
        </div>
        <div className="info"><small>{t(c[0] || '')}</small><h3>{p.name}</h3><span className="price">PKR {p.price}</span>
          {rating && <div className="card-rating"><Stars value={rating.avg} size=".9rem" /> <small>{rating.avg} ({rating.count})</small></div>}</div>
      </Link>
      <button className={`heart ${on ? 'on' : ''}`} onClick={heart} aria-label="Wishlist">{on ? '♥' : '♡'}</button>
    </div>
  );
}
