'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

export default function AdminBanners() {
  const [list, setList] = useState([]);
  const [image, setImage] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => api('/api/admin/banners').then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);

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
      setImage(out.secure_url); setMsg('Image uploaded. Now add the banner.');
    } catch (err) { setMsg(err.message); }
  }
  async function add(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try { await api('/api/banners', 'POST', { image, ...f }); e.target.reset(); setImage(''); setMsg('Added'); load(); }
    catch (err) { setMsg(err.message); }
  }
  const act = (p) => p.then(load).catch((e) => setMsg(e.message));
  return (<>
    <h1>Banners</h1><p>Wide pictures (about 1600 x 600) shown at the top of the home page.</p><p>{msg}</p>
    <form onSubmit={add}>
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /><br />
      {image && <img src={image} alt="" width="240" />}<br />
      <input name="title" placeholder="Title (for accessibility)" />{' '}
      <input name="link" placeholder="Link e.g. /?category=Sale" />{' '}<button>Add banner</button>
    </form>
    {list.map((b) => <div className="card" key={b._id}><img src={b.image} alt="" width="240" /><br />{b.title} {b.link}<div className="row">
      <button onClick={() => act(api(`/api/banners/${b._id}`, 'PATCH', { active: !b.active }))}>{b.active ? 'Hide' : 'Show'}</button>
      <button onClick={() => act(api(`/api/banners/${b._id}`, 'DELETE'))}>Delete</button></div></div>)}
  </>);
}
