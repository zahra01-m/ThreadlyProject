'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { link } from '../lib/categories';
import { useUser, logout } from '../lib/auth';
import { usePolicy } from '../lib/policy';
import { SampleIcon } from './sample-data';

export function Announce() {
  const { t } = useTranslation();
  const { days } = usePolicy();
  return <div className="announce">{t('Cash on delivery across Pakistan')} <span className="dot">•</span> <Link href="/returns">{days}-{t('day easy returns')}</Link></div>;
}
export function Nav() {
  const { t, i18n } = useTranslation();
  const path = usePathname();
  const router = useRouter();
  const user = useUser();
  const ur = i18n.language === 'ur';
  const [n, setN] = useState(0);
  useEffect(() => {
    const upd = () => { try { setN(JSON.parse(localStorage.getItem('cart') || '[]').reduce((s, i) => s + i.qty, 0)); } catch {} };
    upd();
    window.addEventListener('cart', upd); window.addEventListener('storage', upd);
    return () => { window.removeEventListener('cart', upd); window.removeEventListener('storage', upd); };
  }, []);
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);
  const L = (href, label) => <Link href={href} className={path === href || (href !== '/' && path.startsWith(href + '/')) ? 'active' : ''}>{label}</Link>;
  return (
    <nav>
      <Link href="/" className="logo"><img src="/icon.png" alt="" width="44" height="44" />Threadly</Link>
      <div className={`nav-links ${open ? 'open' : ''}`}>
        {L('/', t('Shop'))}{L('/chat', t('AI Stylist'))}{L('/blog', t('Blog'))}{L('/wishlist', t('Wishlist'))}
        {user && <>{L('/orders', t('Orders'))}{L('/account', t('Account'))}</>}
        {user?.role === 'admin' && L('/admin', t('Admin'))}
        {user === null && L('/login', t('Login'))}
        {user && <button className="lang" onClick={() => { logout(); router.push('/'); }}>{t('Logout')}</button>}
      </div>
      <div className="nav-tools">
        {user?.role === 'admin' && <SampleIcon />}
        <Link href="/cart" className={`cartlink ${path === '/cart' ? 'active' : ''}`} aria-label={t('Cart')}><span aria-hidden="true">🛍️</span><span className="cart-text">{t('Cart')}</span>{n > 0 && <span key={n} className="badge-count">{n}</span>}</Link>
        <button className="lang" onClick={() => i18n.changeLanguage(ur ? 'en' : 'ur')}>{ur ? 'English' : 'اردو'}</button>
        <button className="burger" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">{open ? '✕' : '☰'}</button>
      </div>
    </nav>
  );
}
export function Footer() {
  const { t } = useTranslation();
  const { days } = usePolicy();
  const [msg, setMsg] = useState('');
  async function join(e) {
    e.preventDefault();
    try { await api('/api/subscribe', 'POST', { email: new FormData(e.target).get('email') }); e.target.reset(); setMsg(t('Thanks for subscribing!')); }
    catch (err) { setMsg(err.message); }
  }
  return <footer>
    <div className="foot">
      <div><h2>Threadly.</h2><p>{t("Wear your story. Women's clothing store.")}</p>
        <p className="paybadges"><span>VISA</span><span>Mastercard</span><span>COD</span><span>JazzCash</span></p></div>
      <div className="flinks"><b>{t('Shop')}</b>
        <Link href={link('Just In')}>{t('New In')}</Link><Link href={link('Best Sellers')}>{t('Best Sellers')}</Link><Link href={link('Eid Collection')}>{t('Eid Collection')}</Link><Link href={link('Sale')}>{t('Sale')}</Link></div>
      <div className="flinks"><b>{t('Help')}</b>
        <Link href="/returns">{t('Returns & Exchanges')}</Link><Link href="/orders">{t('Track my order')}</Link><Link href="/blog">{t('Blog')}</Link><Link href="/account">{t('My account')}</Link></div>
      <div><b>{t('Stay in touch')}</b>
        <p><small>{t('New arrivals and offers, once in a while.')}</small></p>
        <form onSubmit={join}><input name="email" type="email" placeholder={t('Your email')} aria-label={t('Your email')} required /> <button>{t('Subscribe')}</button></form>
        <p role="status">{msg}</p></div>
    </div>
    <p className="fine">🚚 {t('Cash on delivery')} · 💳 {t('Card payments')} · ↩ {days}-{t('day easy returns')} · 🔒 {t('Secure checkout')}</p>
    <p className="fine copy">© {new Date().getFullYear()} Threadly. {t('All rights reserved.')}</p>
  </footer>;
}
