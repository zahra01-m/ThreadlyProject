'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

export default function Stock() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/api/products').then((d) => setItems(Array.isArray(d) ? d : [])).catch((e) => setMsg(e.message)); }, []);
  const setStock = (pid, vid, value) => setItems((all) => all.map((p) => p._id !== pid ? p : {
    ...p, edited: true, variants: (p.variants || []).map((v) => v._id === vid ? { ...v, stock: Math.max(0, parseInt(value) || 0) } : v) }));
  const save = (p) => api(`/api/products/${p._id}`, 'PUT', { variants: p.variants })
    .then(() => { setMsg(`Saved ${p.name}`); setItems((all) => all.map((x) => x._id === p._id ? { ...x, edited: false } : x)); })
    .catch((e) => setMsg(e.message));
  const shown = items.filter((p) => String(p.name || '').toLowerCase().includes(q.toLowerCase()) && (!lowOnly || (p.variants || []).some((v) => v.stock <= 3))).slice(0, 40);
  return (<>
    <h1>Stock</h1><p>{msg}</p>
    <div className="row"><input placeholder="Search product" value={q} onChange={(e) => setQ(e.target.value)} />
      <label><input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Low stock only (3 or fewer)</label></div>
    <p>Showing {shown.length} of {items.length} (use search for the rest)</p>
    {shown.map((p) => <div className="card" key={p._id}><b>{p.name}</b>
      <div className="row">{(p.variants || []).map((v) => <label key={v._id}>{v.size}/{v.color}{' '}
        <input type="number" min="0" style={{ width: 80 }} value={v.stock} onChange={(e) => setStock(p._id, v._id, e.target.value)} /></label>)}
        {p.edited && <button onClick={() => save(p)}>Save</button>}</div></div>)}
  </>);
}
