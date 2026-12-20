'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../../../lib/api';
import { money } from '../../../lib/cart';

const METHODS = { cod: 'Cash on delivery', card: 'Debit / Credit card', wallet: 'JazzCash / Easypaisa / Bank transfer', points: 'Loyalty points' };
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// Printable receipt / invoice for one order
export default function Receipt() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api(`/api/orders/${id}`).then(setO).catch((e) => setErr(e.message === 'Please log in' ? t('Please log in') : e.message)); }, [id]);
  if (err) return <div className="empty"><div className="emoji">🧾</div><p>{err}</p><Link className="btn" href="/login">{t('Login')}</Link></div>;
  if (!o) return <div className="skeleton" style={{ aspectRatio: '4 / 3', maxWidth: 760, margin: 'auto' }} />;
  const goods = o.items.reduce((s, i) => s + i.price * i.qty, 0);
  return (<>
    <div className="receipt-actions"><Link href="/orders">← {t('My Orders')}</Link><button onClick={() => window.print()}>🖨️ {t('Print or save as PDF')}</button></div>
    <article className="receipt">
      <header>
        <div><h1>Threadly.</h1><small>{t("Women's clothing store")}</small></div>
        <div className="r-id"><b>{t('Receipt')} #{String(o._id).slice(-6).toUpperCase()}</b><br /><small>{fmt(o.createdAt)}</small><br />
          <span className={`pill ${o.status}`}>{t(o.status)}</span> <span className={`pill ${String(o.paymentStatus).replace(/ /g, '-')}`}>{t(o.paymentStatus)}</span></div>
      </header>
      <div className="r-cols">
        <div><h4>{t('Deliver to')}</h4><p>{o.name}<br />{o.address}<br />{o.city}<br />{o.phone}</p></div>
        <div><h4>{t('Payment')}</h4><p>{t(METHODS[o.paymentMethod] || o.paymentMethod)}{o.cardLast4 && <><br />{o.cardBrand} •••• {o.cardLast4}</>}{o.txnId && <><br /><small>{t('Reference')}: {o.txnId}</small></>}{o.paidAt && <><br /><small>{t('Paid on')} {fmt(o.paidAt)}</small></>}</p></div>
        {o.trackingNumber && <div><h4>{t('Courier')}</h4><p>{o.courier}<br />{t('Tracking')}: <b>{o.trackingNumber}</b></p></div>}
      </div>
      <table><thead><tr><th>{t('Item')}</th><th>{t('Size')}</th><th>{t('Qty')}</th><th className="num">{t('Price')}</th><th className="num">{t('Total')}</th></tr></thead>
        <tbody>{o.items.map((i, n) => <tr key={n}><td>{i.name}</td><td>{i.size}{i.color && i.color !== 'As shown' ? ` / ${i.color}` : ''}</td><td>{i.qty}</td><td className="num">PKR {money(i.price)}</td><td className="num">PKR {money(i.price * i.qty)}</td></tr>)}</tbody></table>
      <dl className="r-sum">
        <dt>{t('Subtotal')}</dt><dd>PKR {money(goods)}</dd>
        {o.discount > 0 && <><dt>{t('Discount')}{o.coupon ? ` (${o.coupon})` : ''}</dt><dd>- PKR {money(o.discount)}</dd></>}
        <dt>{t('Delivery')}</dt><dd>{o.deliveryFee ? `PKR ${money(o.deliveryFee)}` : t('Free')}</dd>
        <dt className="grand">{t('Total')}</dt><dd className="grand">PKR {money(o.total)}</dd>
      </dl>
      <p className="r-thanks">{t('Thank you for shopping with Threadly!')}</p>
    </article>
  </>);
}
