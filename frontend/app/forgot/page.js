'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';

export default function Forgot() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(''); setOk(false);
    try {
      await api('/api/forgot', 'POST', Object.fromEntries(new FormData(e.target)));
      setOk(true); setMsg(t('If this email has an account, we have sent a reset link. Please check your inbox (and spam).'));
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }
  return (
    <div className="auth">
      <div className="auth-form" style={{ margin: '0 auto' }}>
        <h1>{t('Forgot your password?')}</h1>
        <p>{t('Enter your email and we will send you a link to choose a new password.')}</p>
        <form onSubmit={submit} className="rise">
          <input name="email" type="email" placeholder={t('Email')} autoComplete="email" required />
          <button className="primary" disabled={busy}>{busy ? '...' : t('Send reset link')}</button>
        </form>
        <p className={ok ? 'okmsg' : 'errmsg'} role="status">{msg}</p>
        <p><Link href="/login">{t('Back to login')}</Link></p>
      </div>
    </div>
  );
}
