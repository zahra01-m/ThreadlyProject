'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import { cover } from '../../../lib/blog';

// Uploads one picture to Cloudinary (same way as the product page) and returns its link
async function uploadImage(file) {
  const { cloud, ...signed } = await api('/api/upload-signature');
  const data = new FormData();
  data.append('file', file);
  Object.entries(signed).forEach(([k, v]) => data.append(k, v));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: data });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error?.message || 'Upload failed');
  return out.secure_url;
}

export default function AdminBlog() {
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState('');
  const [image, setImage] = useState('');
  const load = () => api('/api/admin/posts').then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  async function pick(e, onDone) {
    const file = e.target.files[0];
    if (!file) return;
    setMsg('Uploading picture...');
    try { onDone(await uploadImage(file)); setMsg('Picture uploaded'); } catch (err) { setMsg(err.message); }
  }
  async function add(e) {
    e.preventDefault();
    try { await api('/api/posts', 'POST', { ...Object.fromEntries(new FormData(e.target)), image }); e.target.reset(); setImage(''); setMsg('Published'); load(); }
    catch (err) { setMsg(err.message); }
  }
  const setCover = (p) => (url) => api(`/api/posts/${p._id}`, 'PATCH', { image: url }).then(load);
  return (<>
    <h1>Blog</h1><p>{msg}</p>
    <form onSubmit={add}>
      <input name="title" placeholder="Title, e.g. Winter outfit ideas" size="50" required /><br />
      <input name="excerpt" placeholder="Short summary (shown in Google)" size="50" maxLength={200} required /><br />
      <div className="row">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e, setImage)} />
        {image && <img src={image} alt="Cover preview" style={{ height: 60, borderRadius: 8 }} />}
      </div>
      <small>Cover picture (optional). Without one, a matching Threadly photo is shown automatically.</small><br />
      <textarea name="body" rows="10" cols="60" required placeholder={'Write paragraphs separated by a blank line.\n\n## Start a heading with two # signs\n\n- start a list line with a dash\n\n![picture description](https://link-to-picture.jpg)'} /><br />
      <button>Publish</button>
    </form>
    <p>Tip: use AI tools to draft text, then edit it and add real keywords like "winter suits Pakistan".</p>
    {list.map((p) => <div className="card row" key={p._id}>
      <img src={cover(p)} alt="" style={{ width: 70, height: 50, objectFit: 'cover', borderRadius: 8 }} />
      <a href={`/blog/${p.slug}`}>{p.title}</a>
      <label className="ghost btn" style={{ cursor: 'pointer' }}>Change picture
        <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e, (u) => setCover(p)(u))} /></label>
      <button onClick={() => api(`/api/posts/${p._id}`, 'DELETE').then(load)}>Delete</button></div>)}
  </>);
}
