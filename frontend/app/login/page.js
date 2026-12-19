'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { saveLogin } from '../../lib/auth';

const CLIENT = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const savedRef = () => { try { return localStorage.getItem('ref') || ''; } catch { return ''; } };
const strength = (p) => [p.length >= 8, /[A-Z]/.test(p) && /[a-z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;

export default function Login() {
  const { t } = useTranslation();
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [ref, setRef] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);
  const box = useRef(null);
  const done = (u) => {
    saveLogin(u);
    setOk(true); setMsg(t('Welcome {{name}}', { name: u.name }));
    setTimeout(() => router.push(u.role === 'admin' ? '/admin' : '/'), 1100);
  };

  useEffect(() => {
    setRef(savedRef());
    const v = new URLSearchParams(window.location.search).get('verified');
    if (v) { setOk(v === '1'); setMsg(v === '1' ? t('Your email is verified. Thank you!') : t('This verification link is not valid or has expired.')); }
    if (!CLIENT) return;
    const init = () => {
      window.google.accounts.id.initialize({ client_id: CLIENT, callback: async (r) => {
        try { done(await api('/api/google', 'POST', { credential: r.credential, ref: savedRef() })); } catch (e) { setMsg(e.message); }
      } });
      window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill' });
    };
    if (window.google?.accounts) return init();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = init;
    document.body.appendChild(s);
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(''); setOk(false);
    try { done(await api(signup ? '/api/signup' : '/api/login', 'POST', Object.fromEntries(new FormData(e.target)))); }
    catch (err) { setMsg(err.message); }
    setBusy(false);
  }
  return (
    <div className="auth">
      <div className="auth-art">
        <span className="bubble b1" /><span className="bubble b2" /><span className="bubble b3" />
        <img src="/mark-sm.png" alt="Threadly" width="140" height="141" />
        <h2>{t('Wear your')} {t('story.')}</h2>
        <p>{t('Sign in to track orders, save favourites and earn points.')}</p>
      </div>
      <div className="auth-form">
        <div className="tabs">
          <button className={!signup ? 'on' : ''} onClick={() => { setSignup(false); setMsg(''); }}>{t('Login')}</button>
          <button className={signup ? 'on' : ''} onClick={() => { setSignup(true); setMsg(''); }}>{t('Sign up')}</button>
        </div>
        <h1>{signup ? t('Create your account') : t('Welcome back')}</h1>
        {CLIENT && <><div ref={box} /><p className="or"><span>{t('or')}</span></p></>}
        <form key={String(signup)} onSubmit={submit} className="rise">
          {signup && <input name="name" placeholder={t('Name')} autoComplete="name" required />}
          <input name="email" type="email" placeholder={t('Email')} autoComplete="email" required />
          <div className="pw">
            <input name="password" type={show ? 'text' : 'password'} placeholder={t('Password')} value={pw}
              onChange={(e) => setPw(e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'} required />
            <button type="button" className="ghost eye" onClick={() => setShow(!show)}>{show ? t('Hide') : t('Show')}</button>
          </div>
          {signup && <div className="meter" data-level={strength(pw)}><i /><i /><i /><i /></div>}
          {signup && <input name="ref" placeholder={t('Referral code (optional)')} value={ref} onChange={(e) => setRef(e.target.value)} />}
          <button className="primary" disabled={busy}>{busy ? '...' : t('Submit')}</button>
        </form>
        {!signup && <p><Link href="/forgot">{t('Forgot password?')}</Link></p>}
        <p className={ok ? 'okmsg' : 'errmsg'}>{msg}</p>
      </div>
    </div>
  );
}
