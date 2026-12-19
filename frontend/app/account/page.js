'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { logout } from '../../lib/auth';
import { toast } from '../../lib/toast';

export default function Account() {
  const { t } = useTranslation();
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [orders, setOrders] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    api('/api/me').then(setMe).catch((e) => setErr(e.message));
    api('/api/orders/mine').then(setOrders).catch(() => {});
  }, []);

  if (err) return (<div className="empty"><div className="emoji">👤</div>
    <h2>{t('Please log in')}</h2><p>{t('Sign in to see your points, orders and referral code.')}</p>
    <Link className="btn" href="/login">{t('Login')}</Link></div>);
  if (!me) return <div className="acc-head skeleton" style={{ aspectRatio: 'auto', height: 140 }} />;

  const link = `${window.location.origin}/?ref=${me.referralCode}`;
  const copy = (text, msg) => navigator.clipboard.writeText(text).then(() => toast(msg)).catch(() => toast(text));
  const delivered = orders.filter((o) => o.status === 'Delivered').length;
  const returnsOpen = orders.filter((o) => ['Requested', 'Approved', 'Received'].includes(o.returnReq?.status)).length;
  const share = `https://wa.me/?text=${encodeURIComponent(`${t('Shop at Threadly and get rewards:')} ${link}`)}`;

  return (<>
    <section className="acc-head">
      <div className="avatar big-avatar" aria-hidden="true">{(me.name || '?')[0].toUpperCase()}</div>
      <div className="who"><h1>{me.name}</h1><p>{me.email}</p></div>
      <button className="ghost" onClick={() => { logout(); router.push('/'); }}>{t('Logout')}</button>
    </section>

    {me.emailVerified === false && (
      <div className="card" role="status" style={{ marginBottom: 16 }}>
        <b>{t('Please verify your email')}</b>
        <p style={{ margin: '4px 0 8px' }}>{t('We sent a link to {{email}}. Verifying is needed to receive referral rewards.', { email: me.email })}</p>
        <button onClick={() => api('/api/resend-verification', 'POST').then(() => toast(t('Email sent'))).catch((e) => toast(e.message))}>{t('Send the email again')}</button>
      </div>)}

    <div className="acc-stats">
      <div className="card stat"><div className="ico">⭐</div><div><small>{t('Points')}</small><br /><b>{me.points}</b> <small>(= PKR {me.points})</small></div></div>
      <div className="card stat"><div className="ico">📦</div><div><small>{t('Orders')}</small><br /><b>{orders.length}</b> <small>{delivered} {t('delivered')}</small></div></div>
      <div className="card stat"><div className="ico">👥</div><div><small>{t('Friends who joined')}</small><br /><b>{me.referred}</b> <small>{me.rewarded} {t('Rewarded')}</small></div></div>
      <div className="card stat"><div className="ico">↩</div><div><small>{t('Open returns')}</small><br /><b>{returnsOpen}</b></div></div>
    </div>

    <div className="acc-grid">
      <section className="card">
        <h2>🎁 {t('Invite friends')}</h2>
        <p>{t('Invite friends: when a friend joins and their first order of PKR {{min}} or more is delivered, you both get {{pts}} points.', { min: me.minOrder, pts: me.reward })}</p>
        <div className="codebox"><span>{t('Your referral code')}</span><b>{me.referralCode}</b>
          <button onClick={() => copy(me.referralCode, t('Copied'))}>{t('Copy code')}</button></div>
        <p className="linkbox">{link}</p>
        <div className="row">
          <button onClick={() => copy(link, t('Copied'))}>{t('Copy link')}</button>
          <a className="btn ghostbtn" href={share} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        </div>
      </section>

      <section className="card">
        <h2>{t('Quick links')}</h2>
        <div className="qlinks">
          <Link href="/orders">📦 {t('My Orders')}</Link>
          <Link href="/wishlist">♡ {t('Wishlist')}</Link>
          <Link href="/returns">↩ {t('Returns & Exchanges')}</Link>
          <Link href="/chat">✨ {t('AI Stylist')}</Link>
        </div>
      </section>
    </div>

    <section className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{t('Recent orders')}</h2><Link href="/orders">{t('View all')} →</Link></div>
      {!orders.length && <p>{t('No orders yet')} <Link href="/">{t('Start shopping')}</Link></p>}
      {orders.slice(0, 3).map((o) => <div className="mini-order" key={o._id}>
        <div><b>#{o._id.slice(-6)}</b> <small>{new Date(o.createdAt).toLocaleDateString('en-GB')}</small><br />
          <small>{o.items.map((i) => `${i.name} x${i.qty}`).join(', ')}</small></div>
        <div style={{ textAlign: 'end' }}><span className={`pill ${o.status}`}>{t(o.status)}</span><br /><b>PKR {o.total}</b></div>
      </div>)}
    </section>
  </>);
}
