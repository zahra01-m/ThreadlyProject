'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../../lib/api';

const COURIERS = ['TCS', 'Leopards', 'M&P', 'PostEx', 'Trax', 'Other'];

function Row({ o, done }) {
  const [s, setS] = useState({ status: o.status, courier: o.courier || 'TCS', trackingNumber: o.trackingNumber || '', paymentStatus: o.paymentStatus });
  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });
  const save = () => api(`/api/orders/${o._id}`, 'PATCH', s).then(() => done('Saved')).catch((e) => done(e.message));
  return (
    <div className="card">
      <b>{String(o._id).slice(-6)}</b> <span className={`pill ${o.status}`}>{o.status}</span> <span className={`pill ${String(o.paymentStatus).replace(/ /g, '-')}`}>{o.paymentStatus}</span>{o.returnReq?.status && <> <a href="/admin/returns" className={`pill ${o.returnReq.status}`}>↩ {o.returnReq.kind}: {o.returnReq.status}</a></>} | {o.items.map((i) => `${i.name} (${i.size}) x${i.qty}`).join(', ')}<br />
      PKR {o.total} | {o.paymentMethod}{o.cardLast4 ? ` (${o.cardBrand} •••• ${o.cardLast4})` : ''} {o.txnId && `(ref ${o.txnId})`}<br />
      {o.name} | {o.phone} | {o.address}, {o.city}<br />
      <div className="row">
        <select value={s.status} onChange={set('status')}>{['Pending', 'Shipped', 'Delivered', 'Cancelled'].map((x) => <option key={x}>{x}</option>)}</select>
        <select value={s.paymentStatus} onChange={set('paymentStatus')}>
          {['Unpaid', 'Paid', 'Pending verification', 'Refund due', 'Refunded'].map((x) => <option key={x}>{x}</option>)}</select>
        <select value={s.courier} onChange={set('courier')}>{COURIERS.map((x) => <option key={x}>{x}</option>)}</select>
        <input placeholder="Tracking number" value={s.trackingNumber} onChange={set('trackingNumber')} />
        <button onClick={save}>Save</button>
        <Link className="btn ghostbtn" href={`/orders/${o._id}`}>🧾 Receipt</Link>
        {o.paymentStatus === 'Pending verification' && <button className="ghost" onClick={() => api(`/api/orders/${o._id}`, 'PATCH', { paymentStatus: 'Paid' }).then(() => done('Payment confirmed')).catch((e) => done(e.message))}>✓ Confirm transfer</button>}
        {['Paid', 'Refund due'].includes(o.paymentStatus) && o.status === 'Cancelled' && <button className="ghost" onClick={() => window.confirm(`Refund PKR ${o.total}?${/^pi_/.test(o.txnId || '') ? ' The money goes back to the customer card through Stripe.' : ' You must send the money yourself, this only marks it.'}`) && api(`/api/orders/${o._id}/refund`, 'POST').then((r) => done(r.via === 'stripe' ? 'Refunded through Stripe' : 'Marked as refunded')).catch((e) => done(e.message))}>↩ Refund</button>}
      </div>
    </div>
  );
}

const TABS = ['All', 'Pending', 'Shipped', 'Delivered', 'Cancelled'];
export default function Admin() {
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('All');
  const [msg, setMsg] = useState('');
  const [count, setCount] = useState(50); // orders come in pages of 50, newest first
  const load = (n = count, st = tab) => api(`/api/orders?limit=${n}${st !== 'All' ? `&status=${st}` : ''}`).then((l) => setOrders(Array.isArray(l) ? l.filter((x) => x && x._id) : [])).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  return (<>
    <h1>Admin: Orders</h1>
    <div className="tabs2">{TABS.map((x) => <button key={x} className={x === tab ? 'on' : ''} onClick={() => { setTab(x); setCount(50); load(50, x); }}>{x}</button>)}</div>
    <p>{msg}</p>
    {!orders.length && !msg && <p>No {tab === 'All' ? '' : tab.toLowerCase() + ' '}orders yet. Use the 🧪 icon on the top bar to load sample data.</p>}
    {orders.map((o) => <Row key={o._id + o.status + o.paymentStatus} o={o} done={(m) => { setMsg(m); load(); }} />)}
    {orders.length >= count && <p><button onClick={() => { const n = count + 50; setCount(n); load(n); }}>Load more orders</button></p>}
  </>);
}
