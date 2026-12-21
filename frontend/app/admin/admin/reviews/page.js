'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import Stars from '../../stars';

function Row({ r, done }) {
  const [reply, setReply] = useState(r.reply || '');
  const save = () => api(`/api/reviews/${r._id}/reply`, 'PATCH', { reply }).then(() => done('Reply saved')).catch((e) => done(e.message));
  const remove = () => confirm('Delete this review?') && api(`/api/reviews/${r._id}`, 'DELETE').then(() => done('Deleted')).catch((e) => done(e.message));
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><b>{r.name}</b> · <Stars value={r.rating} /> · <small>{r.productName || r.product}</small>{r.fit && <span className="fit-tag">{r.fit}</span>}</div>
        <small>{new Date(r.createdAt).toLocaleDateString()} · 👍 {r.helpfulCount}</small>
      </div>
      {r.title && <h4 style={{ margin: '6px 0 0' }}>{r.title}</h4>}
      <p>{r.text}</p>
      {r.photo && <img src={r.photo} alt="" width="110" style={{ borderRadius: 10 }} />}
      <div className="row">
        <input style={{ flex: 1, minWidth: 200 }} placeholder="Reply as Threadly (shown under the review)" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={400} />
        <button onClick={save}>Save reply</button>
        <button className="ghost" onClick={remove}>Delete</button>
      </div>
    </div>);
}

export default function AdminReviews() {
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState('');
  const [low, setLow] = useState(false);
  const load = () => api('/api/reviews').then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  const shown = low ? list.filter((r) => r.rating <= 2) : list;
  return (<>
    <h1>Admin: Reviews</h1>
    <div className="row"><label><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> Only 1-2 star reviews</label> <small>{shown.length} shown</small></div>
    <p>{msg}</p>
    {shown.map((r) => <Row key={r._id + (r.reply || '')} r={r} done={(m) => { setMsg(m); load(); }} />)}
    {!shown.length && <p>No reviews yet.</p>}
  </>);
}
