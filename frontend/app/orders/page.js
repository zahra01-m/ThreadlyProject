'use client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { track } from '../../lib/track';
import CardForm, { readCard } from '../card-form';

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
    {orders.map((o) => <div className="card" key={o._id}>
      <b>{t('Order')} {o._id.slice(-6)}</b>: {o.items.map((i) => `${i.name} x${i.qty}`).join(', ')}<br />
      {t('Total')} PKR {o.total} ({t('delivery')} PKR {o.deliveryFee || 0}) | {t(METHODS[o.paymentMethod] || '')}{o.cardLast4 && <> ({o.cardBrand} •••• {o.cardLast4})</>} | {t('Payment')}: <span className={`pill ${String(o.paymentStatus).replace(/ /g, '-')}`}>{t(o.paymentStatus)}</span><br />
      {t('Deliver to')}: {o.name}, {o.address}, {o.city}
      {o.status === 'Cancelled' ? <p><b>{t('Cancelled')}</b></p> :
        <div className="steps">{STEPS.map((s, n) => <span key={s} className={n <= STEPS.indexOf(o.status) ? 'on' : ''}>{t(s)}</span>)}</div>}
      {o.trackingNumber && <p>{t('Courier')}: {o.courier} | {t('Tracking')}: <b>{o.trackingNumber}</b></p>}
      {o.status === 'Pending' && o.paymentMethod === 'card' && o.paymentStatus === 'Unpaid' && <PayNow order={o} done={(m) => { setMsg(m); load(); }} />}
      {o.status === 'Pending' && <button onClick={() => cancel(o._id)}>{t('Cancel order')}</button>}
    </div>)}
    {!orders.length && !msg && <p>{t('No orders yet')}</p>}
  </>);
}
