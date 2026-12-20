'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import ProductCard from '../product-card';

export default function Wishlist() {
  const { t } = useTranslation();
  const [items, setItems] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/api/wishlist').then(setItems).catch((e) => { setMsg(e.message === 'Please log in' ? t('Please log in') : e.message); setItems([]); }); }, []);
  return (<>
    <h1>{t('Wishlist')}</h1>
    {msg && <p>{msg} <Link href="/login">{t('Login')}</Link></p>}
    {items && !items.length && !msg && <div className="empty"><div className="emoji">♡</div>
      <h2>{t('Your wishlist is empty')}</h2><p>{t('Tap the heart on any product to save it here.')}</p><Link className="btn" href="/">{t('Start shopping')}</Link></div>}
    <div className="grid">{(items || []).map((p, i) => <ProductCard key={p._id} p={p} priority={i < 4} saved onUnsave={(id) => setItems((l) => l.filter((x) => x._id !== id))} />)}</div>
  </>);
}
