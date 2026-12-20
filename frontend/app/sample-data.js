'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';

// Admin tool: fills the shop with demo customers, orders, reviews, a flash sale... or removes them again
export function SampleData({ compact = false, onChange }) {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => api('/api/admin/sample').then(setS).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  async function run(kind) {
    if (kind === 'remove' && !window.confirm('Remove all sample customers, orders, reviews and the sample sale? Your real data stays.')) return;
    setBusy(kind); setMsg('');
    try {
      const r = kind === 'remove' ? await api('/api/admin/sample', 'DELETE') : await api('/api/admin/sample', 'POST', { reset: kind === 'reload' });
      setS((old) => ({ ...old, ...r })); toast(kind === 'remove' ? 'Sample data removed' : 'Sample data loaded');
      onChange?.();
    } catch (e) { setMsg(e.message); }
    setBusy('');
  }
  if (!s || Array.isArray(s)) return <p>{msg || 'Loading...'}</p>;
  return (
    <div className="sample">
      {!compact && <h3>🧪 Sample data</h3>}
      {s.loaded
        ? <p className="okmsg">✓ Loaded: {s.users} customers · {s.orders} orders · {s.reviews} reviews · {s.coupons} coupons · {s.sales} flash sale</p>
        : <p>Adds demo customers, orders from the last 30 days, reviews with store replies, a flash sale (so the old price shows crossed out), coupons, a return request and an email campaign. Your products and stock are not changed.</p>}
      <div className="row">
        {!s.loaded && <button onClick={() => run('load')} disabled={!!busy || s.enabled === false}>{busy === 'load' ? 'Loading...' : 'Load sample data'}</button>}
        {s.loaded && <button className="ghost" onClick={() => run('reload')} disabled={!!busy}>{busy === 'reload' ? 'Loading...' : '↻ Reload'}</button>}
        {s.loaded && <button className="ghost" onClick={() => run('remove')} disabled={!!busy}>{busy === 'remove' ? 'Removing...' : '🗑 Remove sample data'}</button>}
      </div>
      {s.enabled === false && <p className="errmsg">Switched off on this server (ALLOW_SAMPLE=off).</p>}
      {msg && <p className="errmsg" role="alert">{msg}</p>}
      {s.loaded && <details open={!compact}><summary>Customer logins for the demo</summary>
        <p><small>Password for all: <b>{s.password}</b></small></p>
        <ul className="logins">{(s.logins || []).slice(0, 4).map((e) => <li key={e}>{e}</li>)}</ul>
        <p><small>Also check: <Link href="/admin">Dashboard</Link> · <Link href="/admin/orders">Orders</Link> · <Link href="/admin/reviews">Reviews</Link> · <Link href="/admin/returns">Returns</Link> · <Link href="/orders">My orders</Link></small></p>
        <p className="warnnote">⚠️ Sample customers have a public password. Remove sample data before your real launch.</p></details>}
    </div>
  );
}

// Small test-tube icon in the top bar (admins only)
export function SampleIcon() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const away = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, []);
  return (
    <div className="sample-icon" ref={ref}>
      <button className="iconbtn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Sample data" title="Load sample data">🧪</button>
      {open && <div className="popover rise" role="dialog" aria-label="Sample data"><SampleData compact /></div>}
    </div>
  );
}
