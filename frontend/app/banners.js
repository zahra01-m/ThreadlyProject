'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';
import { opt } from '../lib/img';

export default function Banners() {
  const [list, setList] = useState([]);
  const [n, setN] = useState(0);
  useEffect(() => { api('/api/banners').then(setList).catch(() => {}); }, []);
  useEffect(() => {
    if (list.length < 2) return;
    const timer = setInterval(() => setN((x) => (x + 1) % list.length), 5000);
    return () => clearInterval(timer);
  }, [list]);
  const b = list[n];
  if (!b) return null;
  const img = <img key={b.image} className="banner-img" src={opt(b.image, 1400)} alt={b.title || 'Banner'} decoding="async" fetchPriority="high" />;
  return <div className="banner">{b.link ? <Link href={b.link}>{img}</Link> : img}
    {list.length > 1 && <div className="dots">{list.map((x, i) => <button key={x._id || i} aria-label={`Banner ${i + 1}`} className={i === n ? 'on' : ''} onClick={() => setN(i)} />)}</div>}
  </div>;
}
