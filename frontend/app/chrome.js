'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';

export function Announce() {
  const { t } = useTranslation();
  return <div className="announce">{t('Cash on delivery across Pakistan')}</div>;
}
export function Nav() {
  const { t, i18n } = useTranslation();
  const path = usePathname();
  const ur = i18n.language === 'ur';
  const [n, setN] = useState(0);
  useEffect(() => {
    const upd = () => { try { setN(JSON.parse(localStorage.getItem('cart') || '[]').reduce((s, i) => s + i.qty, 0)); } catch {} };
    upd();
    window.addEventListener('cart', upd); window.addEventListener('storage', upd);
    return () => { window.removeEventListener('cart', upd); window.removeEventListener('storage', upd); };
  }, []);
  const L = (href, label) => <Link href={href} className={path === href ? 'active' : ''}>{label}</Link>;
  return (
    <nav>
      <Link href="/" className="logo"><img src="/icon.png" alt="" />Threadly</Link>
      {L('/', t('Shop'))}{L('/chat', t('AI Stylist'))}{L('/blog', t('Blog'))}{L('/wishlist', t('Wishlist'))}
      <Link href="/cart" className={path === '/cart' ? 'active' : ''}>{t('Cart')}{n > 0 && <span key={n} className="badge-count">{n}</span>}</Link>
      {L('/orders', t('Orders'))}{L('/account', t('Account'))}{L('/login', t('Login'))}{L('/admin', t('Admin'))}
      <button className="lang" onClick={() => i18n.changeLanguage(ur ? 'en' : 'ur')}>{ur ? 'English' : 'اردو'}</button>
    </nav>
  );
}
export function Footer() {
  const { t } = useTranslation();
  const [msg, setMsg] = useState('');
  async function join(e) {
    e.preventDefault();
    try { await api('/api/subscribe', 'POST', { email: new FormData(e.target).get('email') }); e.target.reset(); setMsg(t('Thanks for subscribing!')); }
    catch (err) { setMsg(err.message); }
  }
  return <footer><h2>Threadly.</h2><p>{t("Wear your story. Women's clothing store.")}</p>
    <form onSubmit={join}><input name="email" type="email" placeholder={t('Your email')} required /> <button>{t('Subscribe')}</button></form>
    <p>{msg}</p></footer>;
}
