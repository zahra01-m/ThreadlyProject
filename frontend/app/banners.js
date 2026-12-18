'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';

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
  const img = <img src={b.image} alt={b.title || 'Banner'} style={{ width: '100%', borderRadius: 24, display: 'block' }} />;
  return <div style={{ marginBottom: 24 }}>{b.link ? <Link href={b.link}>{img}</Link> : img}</div>;
}
