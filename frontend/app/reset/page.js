'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';

export default function Reset() {
  const { t } = useTranslation();
  const router = useRouter();
  const [token, setToken] = useState(null); // read in the browser, so the server and browser HTML match
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get('token') || ''); }, []);

  async function submit(e) {
    e.preventDefault();
    const { password, again } = Object.fromEntries(new FormData(e.target));
    if (password !== again) return setMsg(t('The two passwords are not the same'));
    setBusy(true); setMsg(''); setOk(false);
    try {
      await api('/api/reset', 'POST', { token, password });
      setOk(true); setMsg(t('Password changed. You can log in now.'));
      setTimeout(() => router.push('/login'), 1500);
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }
  if (token === null) return <div className="auth" />;
  if (!token) return (
    <div className="auth"><div className="auth-form" style={{ margin: '0 auto' }}>
      <h1>{t('This link is not valid')}</h1>
      <p><Link href="/forgot">{t('Ask for a new link')}</Link></p>
    </div></div>);
  return (
    <div className="auth">
      <div className="auth-form" style={{ margin: '0 auto' }}>
        <h1>{t('Choose a new password')}</h1>
        <form onSubmit={submit} className="rise">
          <div className="pw">
            <input name="password" type={show ? 'text' : 'password'} placeholder={t('New password (8+ characters)')} minLength={8} autoComplete="new-password" required />
            <button type="button" className="ghost eye" onClick={() => setShow(!show)}>{show ? t('Hide') : t('Show')}</button>
          </div>
          <input name="again" type={show ? 'text' : 'password'} placeholder={t('Type it again')} minLength={8} autoComplete="new-password" required />
          <button className="primary" disabled={busy || ok}>{busy ? '...' : t('Change password')}</button>
        </form>
        <p className={ok ? 'okmsg' : 'errmsg'} role="status">{msg}</p>
        {msg && !ok && <p><Link href="/forgot">{t('Ask for a new link')}</Link></p>}
      </div>
    </div>
  );
}
