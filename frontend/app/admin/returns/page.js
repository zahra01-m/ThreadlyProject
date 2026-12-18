'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

const OPEN = ['Requested', 'Approved', 'Received'];
// what the admin can do next for each status
const ACTIONS = { Requested: ['Approved', 'Rejected'], Approved: ['Received', 'Rejected'], Received: ['Refunded', 'Exchanged'] };
const fmt = (d) => d ? new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';

function Row({ o, done }) {
  const r = o.returnReq;
  const [note, setNote] = useState(r.adminNote || '');
  const go = (status) => api(`/api/orders/${o._id}/return`, 'PATCH', { status, adminNote: note }).then(() => done('Saved')).catch((e) => done(e.message));
  const actions = (ACTIONS[r.status] || []).filter((s) => !(s === 'Refunded' && r.kind !== 'Return') && !(s === 'Exchanged' && r.kind !== 'Exchange'));
  return (<div className="card">
    <b>#{o._id.slice(-6)}</b> <span className="pill">{r.kind}</span> <span className={`pill ${r.status}`}>{r.status}</span>{' '}
    <small>requested {fmt(r.requestedAt)}</small><br />
    {o.name} | {o.phone} | {o.city}<br />
    <b>Items:</b> {(r.items || []).map((n) => o.items[n] && `${o.items[n].name} (${o.items[n].size}) x${o.items[n].qty}`).filter(Boolean).join(', ')}<br />
    <b>Reason:</b> {r.reason}{r.details ? ` — ${r.details}` : ''}<br />
    Order total PKR {o.total} | {o.paymentMethod} | <span className={`pill ${String(o.paymentStatus).replace(/ /g, '-')}`}>{o.paymentStatus}</span>
    {r.restocked && <><br /><small>Stock was added back when the parcel was received.</small></>}
    {actions.length > 0 && <div className="row">
      <input placeholder="Note for the customer (optional)" value={note} onChange={(e) => setNote(e.target.value)} size="34" />
      {actions.map((s) => <button key={s} className={s === 'Rejected' ? 'ghost' : ''} onClick={() => go(s)}>{s === 'Received' ? 'Mark parcel received' : s}</button>)}
    </div>}
    {!actions.length && r.adminNote && <p><small>Note: {r.adminNote}</small></p>}
  </div>);
}

export default function AdminReturns() {
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('open');
  const [msg, setMsg] = useState('');
  const load = () => api('/api/orders').then((l) => setOrders((Array.isArray(l) ? l : []).filter((o) => o?._id && o.returnReq?.status))).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  const list = orders.filter((o) => (tab === 'open') === OPEN.includes(o.returnReq.status));
  return (<>
    <h1>Admin: Returns &amp; exchanges</h1>
    <div className="tabs" style={{ maxWidth: 320 }}>
      <button className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>Open ({orders.filter((o) => OPEN.includes(o.returnReq.status)).length})</button>
      <button className={tab === 'closed' ? 'on' : ''} onClick={() => setTab('closed')}>Closed</button>
    </div>
    <p>{msg}</p>
    {!list.length && <p>Nothing here.</p>}
    {list.map((o) => <Row key={o._id + o.returnReq.status} o={o} done={(m) => { setMsg(m); load(); }} />)}
  </>);
}
