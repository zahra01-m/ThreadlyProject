'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { api, getCart, saveCart } from '../../lib/api';
import { track } from '../../lib/track';
import { money } from '../../lib/cart';
import CardForm, { readCard } from '../card-form';

const LABELS = { cod: 'Cash on delivery', card: 'Debit / Credit card', wallet: 'JazzCash / Easypaisa / Bank transfer' };
const ICONS = { cod: '💵', card: '💳', wallet: '📱' };

export default function Cart() {
  const { t } = useTranslation();
  const [cart, setCart] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [cfg, setCfg] = useState(null);
  const [coupon, setCoupon] = useState('');
  const [usePoints, setUsePoints] = useState(false);
  const [city, setCity] = useState('');
  const [method, setMethod] = useState('cod');
  const [quote, setQuote] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // result screen after ordering
  useEffect(() => { setCart(getCart()); setLoaded(true); api('/api/config').then(setCfg).catch((e) => setMsg(e.message)); }, []);
  const update = (c) => { setCart(c); saveCart(c); setQuote(null); };
  const change = (set) => (e) => { set(e.target.type === 'checkbox' ? e.target.checked : e.target.value); setQuote(null); };
  const setQty = (n, q) => update(cart.map((x, k) => k === n ? { ...x, qty: Math.max(1, q) } : x));
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const saved = cart.reduce((s, i) => s + (i.oldPrice > i.price ? (i.oldPrice - i.price) * i.qty : 0), 0);

  async function check() {
    try { const q = await api('/api/orders/quote', 'POST', { items: cart, coupon, usePoints, city }); setQuote(q); setMsg(''); track('begin_checkout', { value: q.total }); }
    catch (err) { setQuote(null); setMsg(err.message); }
  }
  async function order(e) {
    e.preventDefault();
    if (busy) return;
    const { number, expiry, cvc, holder, ...f } = Object.fromEntries(new FormData(e.target));
    setBusy(true); setMsg('');
    try {
      const o = await api('/api/orders', 'POST', { items: cart, coupon, usePoints, city, paymentMethod: method, ...f });
      update([]);
      if (o.checkoutUrl) { window.location.href = o.checkoutUrl; return; } // real Stripe page
      if (o.needsCard) { // built-in test card payment
        try {
          const p = await api(`/api/orders/${o._id}/pay-card`, 'POST', readCard({ number, expiry, cvc, holder }));
          track('purchase', { value: o.total, transaction_id: o._id });
          setDone({ id: o._id, total: o.total, paid: true, card: `${p.brand} •••• ${p.last4}` });
        } catch (err) { setDone({ id: o._id, total: o.total, paid: false, error: err.message }); }
      } else {
        track('purchase', { value: o.total, transaction_id: o._id });
        setDone({ id: o._id, total: o.total, method });
      }
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  if (done) return (
    <div className="empty rise">
      <div className="emoji">{done.paid === false ? '⚠️' : '🎉'}</div>
      <h2>{done.paid === false ? t('Order saved, payment not completed') : t('Thank you! Your order is placed')}</h2>
      <p>{t('Order')} <b>{done.id.slice(-6)}</b> · PKR {done.total}{done.card && <> · {done.card}</>}</p>
      {done.paid === false && <p className="errmsg">{done.error}<br /><small>{t('You can pay again from My Orders. Unpaid card orders are released after {{n}} minutes.', { n: cfg?.holdMinutes || 60 })}</small></p>}
      {done.method === 'wallet' && <p>{t('We confirm your payment before shipping.')}</p>}
      {done.method === 'cod' && <p>{t('Please keep the cash ready. You pay when the parcel arrives.')}</p>}
      <p><small>{t('We sent the details to your email.')}</small></p>
      <Link className="btn" href={`/orders/${done.id}`}>{t('View receipt')}</Link>{' '}<Link className="btn ghostbtn" href="/orders">{t('Go to my orders')}</Link>{' '}<Link className="btn ghostbtn" href="/">{t('Continue shopping')}</Link>
    </div>);
  if (loaded && !cart.length) return (
    <div className="empty"><div className="emoji">🛍️</div>
      <h2>{msg || t('Your cart is empty')}</h2>
      <Link className="btn" href="/">{t('Start shopping')}</Link>
    </div>);
  return (<>
    <h1>{t('Cart')}</h1>
    <div className="cart-grid">
      <div>{cart.map((i, n) => (
        <div className="card cart-item" key={`${i.product}-${i.size}-${i.color}`}>
          {i.image ? <img src={i.image} alt="" /> : <div className="ph">{i.name[0]}</div>}
          <div style={{ flex: 1 }}>
            <b>{i.name}</b><br /><small>{i.size}{i.color && i.color !== 'As shown' ? ` / ${i.color}` : ''}</small><br />
            <span className="pricebox"><b className="price">PKR {money(i.price * i.qty)}</b>{i.oldPrice > i.price && <s className="was">PKR {money(i.oldPrice * i.qty)}</s>}</span>
          </div>
          <div className="qty"><button onClick={() => setQty(n, i.qty - 1)} aria-label="-">−</button><b>{i.qty}</b><button onClick={() => setQty(n, i.qty + 1)} aria-label="+">+</button></div>
          <button className="ghost" onClick={() => update(cart.filter((_, k) => k !== n))}>{t('Remove')}</button>
        </div>
      ))}</div>
      <aside className="card summary">
        <h2>{t('Order summary')}</h2>
        <p>{t('Subtotal')}: <b>PKR {money(subtotal)}</b></p>
        {saved > 0 && <p className="okmsg">🏷️ {t('You are saving')} PKR {money(saved)}</p>}
        {cfg && <>
          <select value={city} onChange={change(setCity)}>
            <option value="">{t('Choose your city')}</option>{cfg.cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <input placeholder={t('Coupon code')} value={coupon} onChange={change(setCoupon)} />
          <label className="check"><input type="checkbox" checked={usePoints} onChange={change(setUsePoints)} /> <span>{t('Use my points')}</span></label>
          <button className="checkbtn" onClick={check}>{t('Check total')}</button>
          <small className="freenote">{t('Free delivery on goods of PKR {{n}} or more.', { n: cfg.freeFrom })}</small>
          {quote && <div className="rise">
            <p>{t('Discount')}: PKR {quote.discount} | {t('Delivery')}: PKR {quote.fee} ({t(quote.days)})<br />
              <b className="total">{t('Total')}: PKR {quote.total}</b><br /><small>{t('Your points')}: {quote.points}</small></p>
            <form onSubmit={order}>
              <input name="name" placeholder={t('Receiver name')} required />
              <input name="phone" placeholder={t('Mobile 03001234567')} required />
              <input name="address" placeholder={t('Full delivery address')} required />
              <h3>{t('Payment')}</h3>
              {cfg.methods.map((m) => <label className={`opt ${method === m ? 'sel' : ''}`} key={m}>
                <input type="radio" name="pay" checked={method === m} onChange={() => setMethod(m)} /> <span aria-hidden="true">{ICONS[m]}</span> {t(LABELS[m])}</label>)}
              {method === 'card' && quote.total > 0 && (cfg.cardMode === 'demo'
                ? <CardForm />
                : <div className="note">🔒 {t('You will be taken to the secure Stripe page to enter your card details.')}</div>)}
              {method === 'wallet' && <div className="note">
                <p>{t('Send PKR {{n}} to:', { n: quote.total })}</p>
                {cfg.wallet.jazzcash && <p>JazzCash: <b>{cfg.wallet.jazzcash}</b></p>}
                {cfg.wallet.easypaisa && <p>Easypaisa: <b>{cfg.wallet.easypaisa}</b></p>}
                {cfg.wallet.bank && <p>Bank: <b>{cfg.wallet.bank}</b></p>}
                <input name="txnId" placeholder={t('Transaction ID')} required />
                <small>{t('We confirm your payment before shipping.')}</small>
              </div>}
              <button className="primary" disabled={busy}>{busy ? t('Please wait...') : method === 'card' && quote.total > 0 ? `${t('Pay by card')} · PKR ${quote.total}` : t('Place order')}</button>
            </form>
          </div>}
        </>}
        <p className="errmsg" role="alert">{msg}</p>
      </aside>
    </div>
  </>);
}
