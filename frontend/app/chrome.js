'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useUser, logout } from '../lib/auth';
import { usePolicy } from '../lib/policy';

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
  const L = (href, label) => <Link href={href} className={path === href || (href !== '/' && path.startsWith(href + '/')) ? 'active' : ''}>{label}</Link>;
  return (
    <nav>
      <Link href="/" className="logo"><img src="/icon.png" alt="" width="44" height="44" />Threadly</Link>
      {L('/', t('Shop'))}{L('/chat', t('AI Stylist'))}{L('/blog', t('Blog'))}{L('/wishlist', t('Wishlist'))}
      <Link href="/cart" className={path === '/cart' ? 'active' : ''}>{t('Cart')}{n > 0 && <span key={n} className="badge-count">{n}</span>}</Link>
      {user && <>{L('/orders', t('Orders'))}{L('/account', t('Account'))}</>}
      {user?.role === 'admin' && L('/admin', t('Admin'))}
      {user === null && L('/login', t('Login'))}
      {user && <button className="lang" onClick={() => { logout(); router.push('/'); }}>{t('Logout')}</button>}
      <button className="lang" onClick={() => i18n.changeLanguage(ur ? 'en' : 'ur')}>{ur ? 'English' : 'اردو'}</button>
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
      <div><h2>Threadly.</h2><p>{t("Wear your story. Women's clothing store.")}</p></div>
      <div className="flinks"><b>{t('Help')}</b>
        <Link href="/returns">{t('Returns & Exchanges')}</Link><Link href="/orders">{t('Track my order')}</Link><Link href="/blog">{t('Blog')}</Link><Link href="/account">{t('My account')}</Link></div>
      <div><b>{t('Stay in touch')}</b>
        <form onSubmit={join}><input name="email" type="email" placeholder={t('Your email')} required /> <button>{t('Subscribe')}</button></form>
        <p>{msg}</p></div>
    </div>
    <p className="fine">🚚 {t('Cash on delivery')} · ↩ {days}-{t('day easy returns')} · 🔒 {t('Secure checkout')}</p>
  </footer>;
}
