'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

const Row = ({ ok, warn, title, children }) => (
  <li className={ok ? 'good' : warn ? 'warn' : 'bad'}><span aria-hidden="true">{ok ? '✅' : warn ? '⚠️' : '❌'}</span><div><b>{title}</b>{children && <div className="why">{children}</div>}</div></li>
);

// Shows what is set up (email, card payment, AI, pictures) and lets the admin test email and Stripe
export default function SystemCheck() {
  const [h, setH] = useState(null);
  const [to, setTo] = useState('');
  const [res, setRes] = useState(null);
  const [stripe, setStripe] = useState(null);
  const [busy, setBusy] = useState('');
  const load = () => api('/api/admin/health').then(setH).catch((e) => setRes({ ok: false, error: e.message }));
  useEffect(() => { load(); }, []);
  async function testMail() {
    setBusy('mail'); setRes(null);
    try { setRes(await api('/api/admin/mail-test', 'POST', { to })); load(); } catch (e) { setRes({ ok: false, error: e.message }); }
    setBusy('');
  }
  async function testStripe() {
    setBusy('stripe');
    try { setStripe(await api('/api/admin/stripe-check', 'POST')); } catch (e) { setStripe({ ok: false, error: e.message }); }
    setBusy('');
  }
  if (!h?.mail || !h?.payments) return <p>{res?.error || 'Loading...'}</p>;
  const m = h.mail, p = h.payments;
  return (
    <div className="syscheck">
      <h3>🩺 System check</h3>
      <ul className="checks2">
        <Row ok={m.provider !== 'none' && !!m.from} title={`Email: ${m.provider === 'none' ? 'not set up' : m.provider === 'brevo' ? 'Brevo' : 'SMTP'}${m.from ? ` (${m.from})` : ''}`}>
          {(m.problems || []).map((x) => <div key={x}>{x}</div>)}
          {m.provider !== 'none' && <div>Last 24 hours: {m.sent24h} sent, {m.failed24h} failed.</div>}
        </Row>
        <Row ok={p.cards === 'stripe'} warn={p.cards === 'demo'} title={`Card payment: ${p.cards === 'stripe' ? 'Stripe' : p.cards === 'demo' ? 'built-in test card form' : 'off'}`}>
          {p.cards === 'demo' && <div>No real money moves. Add STRIPE_SECRET_KEY (sk_test_...) in backend/.env for the real Stripe page.</div>}
          {p.cards === 'stripe' && !p.stripeWebhook && <div>Add STRIPE_WEBHOOK_SECRET so payments are confirmed even if the customer closes the tab.</div>}
          {p.cards === 'stripe' && <div className="row"><button className="ghost" onClick={testStripe} disabled={busy === 'stripe'}>Test my Stripe key</button>
            {stripe && <span className={stripe.ok ? 'okmsg' : 'errmsg'}>{stripe.ok ? `Key works (${stripe.live ? 'live' : 'test'} mode)` : stripe.error}</span>}</div>}
        </Row>
        <Row ok={p.jazzcash || p.easypaisa || p.bank} warn title="JazzCash / Easypaisa / bank transfer">{!(p.jazzcash || p.easypaisa || p.bank) && 'Optional. Add JAZZCASH_NUMBER, EASYPAISA_NUMBER or BANK_DETAILS to offer it at checkout.'}</Row>
        <Row ok={h.ai} warn title="AI assistant (Gemini)">{!h.ai && 'GEMINI_API_KEY is empty. The chat still shows matching products without AI.'}</Row>
        <Row ok={h.images} warn title="Picture upload (Cloudinary)">{!h.images && 'Needs CLOUDINARY_* in backend/.env for product, banner and review pictures.'}</Row>
        <Row ok={m.whatsapp} warn title="WhatsApp messages (Twilio)">{!m.whatsapp && 'Optional.'}</Row>
        <Row ok={m.adminAlerts} warn title="New-order alert for you">{!m.adminAlerts && 'Set ADMIN_EMAIL in backend/.env to get an email for every order.'}</Row>
      </ul>
      <h4>Send a test email</h4>
      <div className="row"><input type="email" placeholder="Your email (empty = admin email)" value={to} onChange={(e) => setTo(e.target.value)} />
        <button onClick={testMail} disabled={busy === 'mail'}>{busy === 'mail' ? 'Sending...' : 'Send test'}</button></div>
      {res && <p className={res.ok ? 'okmsg' : 'errmsg'} role="status">{res.ok ? `Sent to ${res.to}. Check the inbox (and spam).` : `Failed: ${res.error}`}{res.hint && <><br /><b>Fix:</b> {res.hint}</>}</p>}
      {(m.recent || []).length > 0 && <details><summary>Recent messages ({m.recent.length})</summary>
        <table><tbody>{m.recent.map((r) => <tr key={r._id}><td>{r.ok ? '✅' : '❌'}</td><td><small>{new Date(r.at).toLocaleString()}</small></td><td>{r.kind}</td><td>{r.to}</td><td><small>{r.error || ''}</small></td></tr>)}</tbody></table></details>}
    </div>
  );
}
