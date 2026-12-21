'use client';
import './admin-products.css';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../../lib/api';
import { menu } from '../../../lib/categories';
import { toast } from '../../../lib/toast';

const PER = 20;
const blank = () => ({ name: '', price: '', comparePrice: '', fabric: '', care: '', highlights: '', description: '', image: '', sizeChart: '', categories: [],
  variants: ['S', 'M', 'L'].map((size) => ({ size, color: 'As shown', stock: 10 })) });
const total = (p) => (p.variants || []).reduce((s, v) => s + (Number(v.stock) || 0), 0);

export default function AdminProducts() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null); // null = editor closed
  const [id, setId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/products').then(setItems).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!form) return;
    const esc = (e) => e.key === 'Escape' && setForm(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [form]);

  const allCats = useMemo(() => [...new Set(menu.flatMap(([, l]) => l))], []);
  const shown = useMemo(() => (items || []).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) && (!cat || (p.categories || []).includes(cat))), [items, q, cat]);
  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const cur = Math.min(page, pages);
  const slice = shown.slice((cur - 1) * PER, cur * PER);

  const openNew = (copyOf) => { setId(null); setMsg(''); setForm(copyOf ? { ...blank(), ...copyOf, name: copyOf.name + ' (copy)', categories: [...(copyOf.categories || [])],
    variants: (copyOf.variants || []).map(({ size, color, stock }) => ({ size, color, stock })) } : blank()); };
  const openEdit = (p) => { setId(p._id); setMsg(''); setForm({ name: p.name, price: p.price, comparePrice: p.comparePrice || '', fabric: p.fabric || '', care: p.care || '', highlights: (p.highlights || []).join('\n'), description: p.description || '', image: p.image || '', sizeChart: p.sizeChart || '',
    categories: [...(p.categories || [])], variants: (p.variants || []).map(({ size, color, stock }) => ({ size, color, stock })) }); };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setV = (i, k, v) => setForm({ ...form, variants: form.variants.map((x, n) => (n === i ? { ...x, [k]: v } : x)) });
  const toggle = (c) => setForm({ ...form, categories: form.categories.includes(c) ? form.categories.filter((x) => x !== c) : [...form.categories, c] });

  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setMsg('Uploading picture...');
    try {
      const { cloud, ...signed } = await api('/api/upload-signature');
      const data = new FormData();
      data.append('file', file);
      Object.entries(signed).forEach(([k, v]) => data.append(k, v));
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: data });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error?.message || 'Upload failed');
      setForm((f) => ({ ...f, image: out.secure_url })); setMsg('Picture uploaded. Press Save.');
    } catch (err) { setMsg(err.message); }
  }
  async function save(e) {
    e.preventDefault();
    const variants = form.variants.map((v) => ({ size: String(v.size).trim(), color: String(v.color).trim() || 'As shown', stock: Number(v.stock) }));
    if (!form.name.trim()) return setMsg('Enter a name');
    if (!(Number(form.price) >= 0) || form.price === '') return setMsg('Enter a price');
    if (!variants.length || variants.some((v) => !v.size || !Number.isInteger(v.stock) || v.stock < 0)) return setMsg('Each size needs a name and a stock number (0 or more)');
    setBusy(true);
    try {
      await api(id ? `/api/products/${id}` : '/api/products', id ? 'PUT' : 'POST', { ...form, name: form.name.trim(), price: Number(form.price), comparePrice: form.comparePrice === '' ? '' : Number(form.comparePrice), variants });
      toast(id ? 'Product updated' : 'Product added'); setForm(null); setMsg(''); load();
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }
  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try { await api(`/api/products/${p._id}`, 'DELETE'); toast('Deleted'); load(); } catch (err) { setMsg(err.message); }
  }

  return (<>
    <h1>Products</h1>
    <div className="ap-bar">
      <input type="search" placeholder="Search products" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      <select value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
        <option value="">All categories</option>{allCats.map((c) => <option key={c}>{c}</option>)}
      </select>
      <button onClick={() => openNew()}>+ New product</button>
      <span className="ap-count">{items ? `${shown.length} products` : 'Loading...'}</span>
    </div>
    {msg && !form && <p className="errmsg">{msg}</p>}
    {!items && [1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ aspectRatio: '10 / 1', margin: '8px 0' }} />)}
    {slice.map((p) => (
      <div className="ap-row" key={p._id}>
        {p.image ? <img src={p.image} alt="" loading="lazy" /> : <div className="ap-ph">{p.name[0]}</div>}
        <div className="ap-name"><b>{p.name}</b><small>{(p.categories || []).slice(0, 3).join(' · ') || 'No category'}</small></div>
        <b>PKR {p.price}</b>
        <span className={`pill ${total(p) <= 3 ? 'Cancelled' : 'Delivered'}`}>{total(p)} in stock</span>
        <div className="ap-actions">
          <button onClick={() => openEdit(p)}>Edit</button>
          <button className="ghost" onClick={() => openNew(p)}>Copy</button>
          <button className="ghost" onClick={() => remove(p)}>Delete</button>
        </div>
      </div>
    ))}
    {items && !slice.length && <p>No products match.</p>}
    {pages > 1 && <div className="ap-pager">
      <button className="ghost" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>← Previous</button>
      <span>Page {cur} of {pages}</span>
      <button className="ghost" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next →</button>
    </div>}

    {form && <>
      <div className="ap-backdrop" onClick={() => setForm(null)} />
      <aside className="ap-drawer" role="dialog" aria-label="Product editor">
        <header><h2>{id ? 'Edit product' : 'New product'}</h2><button className="ghost" onClick={() => setForm(null)} aria-label="Close">✕</button></header>
        <form onSubmit={save}>
          <label>Name<input value={form.name} onChange={set('name')} required /></label>
          <label>Price (PKR)<input type="number" min="0" value={form.price} onChange={set('price')} required /></label>
          <label>Old price (PKR) <small>optional: shown crossed out, e.g. before a sale</small><input type="number" min="0" value={form.comparePrice} onChange={set('comparePrice')} /></label>
          <label>Description<textarea rows="3" value={form.description} onChange={set('description')} /></label>
          <label>Highlights <small>one per line, shown as ticks</small><textarea rows="3" placeholder={'Soft cotton lawn\nEmbroidered neckline'} value={form.highlights} onChange={set('highlights')} /></label>
          <label>Fabric<input value={form.fabric} onChange={set('fabric')} placeholder="e.g. Cotton lawn" /></label>
          <label>Care instructions<input value={form.care} onChange={set('care')} placeholder="e.g. Dry clean only" /></label>
          <label>Picture</label>
          <div className="ap-img">
            {form.image ? <img src={form.image} alt="Preview" /> : null}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} />
          </div>
          <label>Categories <small>({form.categories.length} selected)</small></label>
          {menu.map(([group, list]) => (
            <details key={group} open={list.some((c) => form.categories.includes(c))}>
              <summary>{group} <small>({list.filter((c) => form.categories.includes(c)).length})</small></summary>
              <div className="ap-chips">{list.map((c) => (
                <button type="button" key={c} className={form.categories.includes(c) ? 'on' : ''} onClick={() => toggle(c)}>{c}</button>))}</div>
            </details>
          ))}
          <label>Sizes and stock</label>
          {form.variants.map((v, i) => (
            <div className="ap-var" key={i}>
              <input value={v.size} placeholder="Size" onChange={(e) => setV(i, 'size', e.target.value)} />
              <input value={v.color} placeholder="Colour" onChange={(e) => setV(i, 'color', e.target.value)} />
              <input type="number" min="0" value={v.stock} onChange={(e) => setV(i, 'stock', e.target.value)} />
              <button type="button" className="ghost" onClick={() => setForm({ ...form, variants: form.variants.filter((_, n) => n !== i) })} aria-label="Remove">✕</button>
            </div>
          ))}
          <button type="button" className="ghost" onClick={() => setForm({ ...form, variants: [...form.variants, { size: '', color: 'As shown', stock: 10 }] })}>+ Add size</button>
          <details><summary>Extra size notes (optional)</summary>
            <textarea rows="3" placeholder="e.g. Model is 165 cm and wears S" value={form.sizeChart} onChange={set('sizeChart')} /></details>
          {msg && <p className="errmsg">{msg}</p>}
          <div className="ap-foot"><button disabled={busy}>{busy ? 'Saving...' : 'Save product'}</button><button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      </aside>
    </>}
  </>);
}
