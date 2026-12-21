'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

const when = (d) => new Date(d).toLocaleString();

export default function Deals() {
  const [products, setProducts] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [sales, setSales] = useState([]);
  const [picked, setPicked] = useState([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => {
    api('/api/coupons').then(setCoupons).catch((e) => setMsg(e.message));
    api('/api/sales').then(setSales).catch((e) => setMsg(e.message));
  };
  useEffect(() => { api('/api/products').then(setProducts).catch((e) => setMsg(e.message)); load(); }, []);

  async function submit(e, path, build) {
    e.preventDefault();
    try { await api(path, 'POST', build(new FormData(e.target))); e.target.reset(); setPicked([]); setMsg('Saved'); load(); }
    catch (err) { setMsg(err.message); }
  }
  const remove = (path) => api(path, 'DELETE').then(load).catch((e) => setMsg(e.message));
  const coupon = (f) => ({ code: f.get('code'), percent: Number(f.get('percent')),
    firstOrderOnly: f.get('first') === 'on', maxUses: f.get('maxUses') || undefined, perUser: f.get('perUser') || undefined, expiresAt: new Date(f.get('expiresAt')).toISOString() });
  const sale = (f) => ({ products: picked, percent: Number(f.get('percent')),
    startAt: new Date(f.get('startAt')).toISOString(), endAt: new Date(f.get('endAt')).toISOString() });
  const found = q ? products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 12) : [];
  const nameOf = (id) => products.find((p) => p._id === id)?.name || id;

  return (<>
    <h1>Deals</h1><p>{msg}</p>
    <h2>Coupons</h2>
    <form onSubmit={(e) => submit(e, '/api/coupons', coupon)}>
      <input name="code" placeholder="Code e.g. WELCOME10" required />{' '}
      <input name="percent" type="number" min="1" max="90" placeholder="% off" required />{' '}
      <label>Expires <input name="expiresAt" type="datetime-local" required /></label>{' '}
      <input name="maxUses" type="number" min="1" placeholder="Max uses (all)" />{' '}
      <input name="perUser" type="number" min="1" placeholder="Per customer" />{' '}
      <label><input name="first" type="checkbox" /> First order only</label>{' '}<button>Create coupon</button>
    </form>
    {coupons.map((c) => <div className="card" key={c._id}><b>{c.code}</b> {c.percent}% off {c.firstOrderOnly && '(first order)'} · used {c.usedCount || 0}{c.maxUses ? ` of ${c.maxUses}` : ''}{c.perUser ? ` · ${c.perUser} per customer` : ''} · until {when(c.expiresAt)}{' '}
      <button onClick={() => remove(`/api/coupons/${c._id}`)}>Delete</button></div>)}
    <h2>Flash sales</h2>
    <form onSubmit={(e) => submit(e, '/api/sales', sale)}>
      <input placeholder="Search a product to add" value={q} onChange={(e) => setQ(e.target.value)} />
      {found.map((p) => <div key={p._id}><button type="button" onClick={() => setPicked((x) => x.includes(p._id) ? x : [...x, p._id])}>+ {p.name}</button></div>)}
      <p>Chosen: {picked.length ? picked.map(nameOf).join(', ') : 'none yet'}{' '}
        {picked.length > 0 && <button type="button" onClick={() => setPicked([])}>Clear</button>}</p>
      <input name="percent" type="number" min="1" max="90" placeholder="% off" required />{' '}
      <label>Start <input name="startAt" type="datetime-local" required /></label>{' '}
      <label>End <input name="endAt" type="datetime-local" required /></label>{' '}<button>Create sale</button>
    </form>
    {sales.map((s) => <div className="card" key={s._id}><b>{s.percent}% off</b>, {when(s.startAt)} to {when(s.endAt)}<br />
      {s.names.join(', ')}<br /><button onClick={() => remove(`/api/sales/${s._id}`)}>Delete</button></div>)}
  </>);
}
