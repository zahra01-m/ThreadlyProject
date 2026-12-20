'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { track } from '../../lib/track';
import CardForm, { readCard } from '../card-form';
import { usePolicy } from '../../lib/policy';
import { money } from '../../lib/cart';

const STEPS = ['Pending', 'Shipped', 'Delivered'];
const METHODS = { cod: 'Cash on delivery', card: 'Debit / Credit card', wallet: 'JazzCash / Easypaisa / Bank transfer', points: 'Points' };

function PayNow({ order, done }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function start() {
    setBusy(true); setErr('');
    try {
      const r = await api(`/api/orders/${order._id}/pay`, 'POST');
      if (r.checkoutUrl) window.location.href = r.checkoutUrl; else setOpen(true);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function pay(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const p = await api(`/api/orders/${order._id}/pay-card`, 'POST', readCard(Object.fromEntries(new FormData(e.target))));
      track('purchase', { value: order.total, transaction_id: order._id });
      setOpen(false); done(t('Payment received. Thank you!') + ` (${p.brand} •••• ${p.last4})`);
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  }
  return (<div className="payrow">
    {!open && <button className="primary" onClick={start} disabled={busy}>💳 {t('Pay now')} · PKR {order.total}</button>}
    {open && <form onSubmit={pay} className="paybox"><CardForm />
      <button className="primary" disabled={busy}>{busy ? t('Please wait...') : `${t('Pay by card')} · PKR ${order.total}`}</button>{' '}
      <button type="button" className="ghost" onClick={() => setOpen(false)}>{t('Cancel')}</button></form>}
    {err && <p className="errmsg" role="alert">{err}</p>}
  </div>);
}

const RSTEPS = ['Requested', 'Approved', 'Received'];
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// Return / exchange: request form, or the progress of a request that was already sent
function ReturnBox({ order, done }) {
  const { t } = useTranslation();
  const { days, reasons } = usePolicy();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [picked, setPicked] = useState(() => order.items.map((_, n) => n));
  const r = order.returnReq;

  if (r?.status) {
    const final = r.kind === 'Exchange' ? 'Exchanged' : 'Refunded';
    const flow = [...RSTEPS, final];
    return (<div className="note returnbox">
      <b>↩ {t(r.kind)} {t('request')}</b> <span className={`pill ${r.status}`}>{t(r.status)}</span>
      <p><small>{t(r.reason)}{r.details ? ` — ${r.details}` : ''} · {fmt(r.requestedAt)}</small></p>
      {r.status === 'Rejected'
        ? <p className="errmsg">{t('Your request was not approved.')}</p>
        : <div className="steps">{flow.map((s, n) => <span key={s} className={n <= flow.indexOf(r.status) ? 'on' : ''}>{t(s)}</span>)}</div>}
      {r.status === 'Approved' && <p>{t('Approved. Please pack the item with its tags and hand it to our courier.')}</p>}
      {r.adminNote && <p><b>{t('Note from Threadly')}:</b> {r.adminNote}</p>}
    </div>);
  }
  if (order.status !== 'Delivered') return null;
  const end = new Date(+new Date(order.deliveredAt || order.updatedAt) + days * 864e5);
  const left = Math.ceil((end - Date.now()) / 864e5);
  if (left <= 0) return <p><small>{t('The return period for this order ended on')} {fmt(end)}. <Link href="/returns">{t('Return policy')}</Link></small></p>;

  async function send(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = Object.fromEntries(new FormData(e.target));
    try {
      await api(`/api/orders/${order._id}/return`, 'POST', { kind: f.kind, reason: f.reason, details: f.details, items: picked });
      setOpen(false); done(t('Your request was sent. We will message you soon.'));
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  }
  return (<div className="returnbox">
    {!open && <><button className="ghost" onClick={() => setOpen(true)}>↩ {t('Return or exchange')}</button>
      {' '}<small>{left} {t(left === 1 ? 'day left' : 'days left')} · <Link href="/returns">{t('Return policy')}</Link></small></>}
    {open && <form onSubmit={send} className="note">
      <h3>{t('Return or exchange')}</h3>
      <div className="row">
        <label className="opt"><input type="radio" name="kind" value="Return" defaultChecked /> {t('Return for refund')}</label>
        <label className="opt"><input type="radio" name="kind" value="Exchange" /> {t('Exchange (other size)')}</label>
      </div>
      <p><b>{t('Which items?')}</b></p>
      {order.items.map((i, n) => <label className="opt" key={n}>
        <input type="checkbox" checked={picked.includes(n)} onChange={(e) => setPicked(e.target.checked ? [...picked, n] : picked.filter((x) => x !== n))} />{' '}
        {i.name} ({i.size}{i.color ? `, ${i.color}` : ''}) x{i.qty}</label>)}
      <select name="reason" required defaultValue=""><option value="" disabled>{t('Choose a reason')}</option>{reasons.map((x) => <option key={x} value={x}>{t(x)}</option>)}</select>
      <textarea name="details" rows="3" maxLength="500" placeholder={t('Tell us more (for an exchange, write the size you need)')} style={{ width: '100%' }} />
      <button className="primary" disabled={busy || !picked.length}>{busy ? t('Please wait...') : t('Send request')}</button>{' '}
      <button type="button" className="ghost" onClick={() => setOpen(false)}>{t('Cancel')}</button>
      {err && <p className="errmsg" role="alert">{err}</p>}
    </form>}
  </div>);
}

export default function Orders() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/orders/mine').then(setOrders).catch((e) => setMsg(e.message));
  useEffect(() => {
    const q = new URLSearchParams(window.location.search); // back from Stripe
    if (q.get('session_id')) {
      api(`/api/stripe/confirm?order=${q.get('order')}&session_id=${q.get('session_id')}`)
        .then((r) => {
          const key = `paid-${q.get('order')}`;
          if (r.paid && !sessionStorage.getItem(key)) { sessionStorage.setItem(key, '1'); track('purchase', { value: r.total, transaction_id: q.get('order') }); }
          setMsg(r.paid ? t('Payment received. Thank you!') : t('Payment not completed yet.'));
        })
        .catch((e) => setMsg(e.message)).finally(load);
    } else { if (q.get('cancelled')) setMsg(t('Payment was cancelled. You can pay again below.')); load(); }
  }, []);
  const cancel = (id) => api(`/api/orders/${id}/cancel`, 'POST').then(load).catch((e) => setMsg(e.message));
  return (<>
    <h1>{t('My Orders')}</h1>{msg && <p className="okmsg" role="status">{msg}</p>}
    {orders.map((o) => <div className="card order" key={o._id}>
      <div className="order-head">
        <div><b>{t('Order')} #{o._id.slice(-6).toUpperCase()}</b><br /><small>{fmt(o.createdAt)}</small></div>
        <div className="order-total"><b>PKR {money(o.total)}</b><br /><span className={`pill ${o.status}`}>{t(o.status)}</span></div>
      </div>
      <ul className="order-items">{o.items.map((i, n) => <li key={n}><span>{i.name} <small>({i.size}{i.color && i.color !== 'As shown' ? `, ${i.color}` : ''}) x{i.qty}</small></span><span>PKR {money(i.price * i.qty)}</span></li>)}</ul>
      <p className="order-meta">{t(METHODS[o.paymentMethod] || '')}{o.cardLast4 && <> ({o.cardBrand} •••• {o.cardLast4})</>} · {t('Payment')}: <span className={`pill ${String(o.paymentStatus).replace(/ /g, '-')}`}>{t(o.paymentStatus)}</span><br />
        {t('Deliver to')}: {o.name}, {o.address}, {o.city}</p>
      {o.status === 'Cancelled' ? <p><b>{t('Cancelled')}</b></p> :
        <div className="steps">{STEPS.map((s, n) => <span key={s} className={n <= STEPS.indexOf(o.status) ? 'on' : ''}>{t(s)}</span>)}</div>}
      {o.trackingNumber && <p>{t('Courier')}: {o.courier} | {t('Tracking')}: <b>{o.trackingNumber}</b></p>}
      <div className="row">
        {o.status === 'Pending' && o.paymentMethod === 'card' && o.paymentStatus === 'Unpaid' && <PayNow order={o} done={(m) => { setMsg(m); load(); }} />}
        <Link className="btn ghostbtn" href={`/orders/${o._id}`}>🧾 {t('Receipt')}</Link>
        {o.status === 'Delivered' && o.items[0]?.product && <Link className="btn ghostbtn" href={`/product/${o.items[0].product}#reviews`}>⭐ {t('Write a review')}</Link>}
        {o.status === 'Pending' && <button className="ghost" onClick={() => window.confirm(t('Cancel this order?')) && cancel(o._id)}>{t('Cancel order')}</button>}
      </div>
      <ReturnBox order={o} done={(m) => { setMsg(m); load(); }} />
    </div>)}
    {!orders.length && !msg && <div className="empty"><div className="emoji">📦</div><p>{t('No orders yet')}</p><Link className="btn" href="/">{t('Start shopping')}</Link></div>}
  </>);
}
