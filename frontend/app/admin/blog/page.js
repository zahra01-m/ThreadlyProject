'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

export default function AdminBlog() {
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/admin/posts').then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  async function add(e) {
    e.preventDefault();
    try { await api('/api/posts', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); setMsg('Published'); load(); }
    catch (err) { setMsg(err.message); }
  }
  return (<>
    <h1>Blog</h1><p>{msg}</p>
    <form onSubmit={add}>
      <input name="title" placeholder="Title, e.g. Winter outfit ideas" size="50" required /><br />
      <input name="excerpt" placeholder="Short summary (shown in Google)" size="50" maxLength={200} required /><br />
      <textarea name="body" rows="10" cols="60" required placeholder={'Write paragraphs separated by a blank line.\n\n## Start a heading with two # signs'} /><br />
      <button>Publish</button>
    </form>
    <p>Tip: use AI tools to draft text, then edit it and add real keywords like "winter suits Pakistan".</p>
    {list.map((p) => <div className="card" key={p._id}><a href={`/blog/${p.slug}`}>{p.title}</a>{' '}
      <button onClick={() => api(`/api/posts/${p._id}`, 'DELETE').then(load)}>Delete</button></div>)}
  </>);
}
