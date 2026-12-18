'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import { menu } from '../../../lib/categories';

const empty = { name: '', categories: [], price: '', description: '', variants: 'M,Blue,10', image: '', sizeChart: '' };

export default function AdminProducts() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [id, setId] = useState(null);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/products').then(setItems).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setMsg('Uploading...');
    try {
      const { cloud, ...signed } = await api('/api/upload-signature');
      const data = new FormData();
      data.append('file', file);
      Object.entries(signed).forEach(([k, v]) => data.append(k, v));
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: data });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error?.message || 'Upload failed');
      setForm((f) => ({ ...f, image: out.secure_url }));
      setMsg('Image uploaded. Now save the product.');
    } catch (err) { setMsg(err.message); }
  }

  async function save(e) {
    e.preventDefault();
    const variants = form.variants.trim().split('\n').map((line) => {
      const [size, color, stock] = line.split(',').map((x) => x.trim());
      return { size, color, stock: Number(stock) };
    });
    if (variants.some((v) => !v.size || !v.color || !Number.isInteger(v.stock) || v.stock < 0))
      return setMsg('Write each line as size,color,stock');
    try {
      await api(id ? `/api/products/${id}` : '/api/products', id ? 'PUT' : 'POST',
        { ...form, price: Number(form.price), variants });
      setForm(empty); setId(null); setMsg('Saved'); load();
    } catch (err) { setMsg(err.message); }
  }
  function edit(p) {
    setId(p._id);
    setForm({ name: p.name, categories: p.categories || [], price: p.price, description: p.description || '', image: p.image || '', sizeChart: p.sizeChart || '',
      variants: p.variants.map((v) => `${v.size},${v.color},${v.stock}`).join('\n') });
  }
  async function remove(p) {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    try { await api(`/api/products/${p._id}`, 'DELETE'); load(); } catch (err) { setMsg(err.message); }
  }
  return (<>
    <h1>Admin: Products</h1>
    <form onSubmit={save}>
      <input placeholder="Name" required {...field('name')} />{' '}
            <input type="number" min="0" placeholder="Price" required {...field('price')} /><br />
      {menu.map(([group, list]) => <div className="checks" key={group}><b>{group}:</b>
        {list.map((c) => <label key={c}>
          <input type="checkbox" checked={form.categories.includes(c)} onChange={(e) => setForm({ ...form,
            categories: e.target.checked ? [...form.categories, c] : form.categories.filter((x) => x !== c) })} /> {c}
        </label>)}</div>)}
      <input placeholder="Description" {...field('description')} /><br />
      <textarea rows="4" cols="30" required {...field('variants')} /><br />
      <textarea rows="3" cols="50" placeholder="Size chart, e.g. S: 155-165 cm, 45-60 kg; M: ..." {...field('sizeChart')} /><br />
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /><br />
      {form.image && <><img src={form.image} alt="Preview" width="120" /><br /></>}
      <button>{id ? 'Update' : 'Add'} product</button>
      {id && <button type="button" onClick={() => { setId(null); setForm(empty); }}>Cancel</button>}
    </form>
    <p>{msg}</p>
    {items.map((p) => <div className="card" key={p._id}>
      {p.name} | PKR {p.price}{' '}
      <button onClick={() => edit(p)}>Edit</button> <button onClick={() => remove(p)}>Delete</button>
    </div>)}
  </>);
}
