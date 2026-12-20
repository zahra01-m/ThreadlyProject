import crypto from 'node:crypto';
import { MailLog } from './models.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const API_URL = () => process.env.API_URL || 'http://localhost:5000';
export const clientUrl = () => String(process.env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim();
export const token = (id) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(String(id)).digest('hex').slice(0, 24);
const money = (n) => 'PKR ' + Number(n || 0).toLocaleString('en-US');

// ---------------------------------------------------------------------------------------------
// Which service sends the email?  1) Brevo (BREVO_API_KEY + EMAIL_FROM)   2) any SMTP, e.g. Gmail (SMTP_HOST, SMTP_USER, SMTP_PASS)
// Set MAIL_PROVIDER=brevo or MAIL_PROVIDER=smtp to force one.
// ---------------------------------------------------------------------------------------------
const smtpReady = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const brevoReady = () => Boolean(process.env.BREVO_API_KEY);
export const provider = () => {
  const forced = String(process.env.MAIL_PROVIDER || '').toLowerCase();
  if (forced === 'smtp' && smtpReady()) return 'smtp';
  if (forced === 'brevo' && brevoReady()) return 'brevo';
  return brevoReady() ? 'brevo' : smtpReady() ? 'smtp' : 'none';
};
const fromEmail = () => process.env.EMAIL_FROM || (provider() === 'smtp' ? process.env.SMTP_USER : '');
const fromName = () => process.env.EMAIL_FROM_NAME || 'Threadly';

// Plain-language status for the admin page (never includes passwords or keys)
export function mailStatus() {
  const p = provider(), problems = [];
  if (p === 'none') problems.push('No email service is set up. Fill BREVO_API_KEY + EMAIL_FROM in backend/.env (or SMTP_HOST, SMTP_USER, SMTP_PASS for Gmail).');
  if (p === 'brevo' && !fromEmail()) problems.push('EMAIL_FROM is empty. It must be a sender you verified in Brevo.');
  if (p === 'smtp' && !fromEmail()) problems.push('Set EMAIL_FROM (or SMTP_USER) as the sender address.');
  if (process.env.API_URL === undefined) problems.push('API_URL is not set, so unsubscribe links point to localhost.');
  if (/localhost/.test(clientUrl()) && process.env.NODE_ENV === 'production') problems.push('CLIENT_URL still points to localhost; links in emails will not open for customers.');
  return { provider: p, from: fromEmail() || null, fromName: fromName(), whatsapp: Boolean(process.env.TWILIO_SID && process.env.TWILIO_TOKEN && process.env.TWILIO_WHATSAPP_FROM),
    adminAlerts: Boolean(process.env.ADMIN_EMAIL), problems };
}

// Turns the raw error of the email service into a sentence that tells you what to fix
function hintFor(provider, status, message = '') {
  const m = String(message).toLowerCase();
  if (provider === 'brevo') {
    if (status === 401 || /key not found|unauthorized|invalid.*key/.test(m)) return 'BREVO_API_KEY is wrong or was deleted. Create a new API key in Brevo > SMTP & API > API Keys.';
    if (/sender|from/.test(m)) return `The sender "${fromEmail()}" is not verified in Brevo. Open Brevo > Senders, Domains & Dedicated IPs > Senders and verify this address, or change EMAIL_FROM to a verified one.`;
    if (/not yet activated|account.*(not|in)|contact us/.test(m)) return 'Your Brevo account is not activated for sending yet. Brevo must approve a new account first (check their email or contact Brevo support).';
    if (status === 402 || /credit|limit|quota/.test(m)) return 'Brevo daily sending limit reached.';
  }
  if (provider === 'smtp') {
    if (/invalid login|535|username and password|auth/.test(m)) return 'SMTP login failed. For Gmail use an App Password (Google Account > Security > 2-Step Verification > App passwords), not your normal password.';
    if (/econnrefused|etimedout|enotfound|getaddrinfo/.test(m)) return 'Cannot reach the SMTP server. Check SMTP_HOST and SMTP_PORT (Gmail: smtp.gmail.com and 465).';
    if (/nodemailer/.test(m)) return 'Run "npm install" inside the backend folder (nodemailer is needed for SMTP).';
  }
  return '';
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (html) => String(html).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|h\d)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();

async function viaBrevo(to, subject, html, text) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: fromName(), email: fromEmail() }, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
  });
  if (!res.ok) {
    const raw = await res.text();
    let message = raw; try { message = JSON.parse(raw).message || raw; } catch { /* keep raw text */ }
    const e = new Error(`Brevo ${res.status}: ${message}`); e.status = res.status; e.hint = hintFor('brevo', res.status, message); throw e;
  }
}
let transport;
async function viaSmtp(to, subject, html, text) {
  const nm = await import('nodemailer').catch(() => null);
  if (!nm) { const e = new Error('nodemailer is not installed'); e.hint = hintFor('smtp', 0, 'nodemailer'); throw e; }
  const port = Number(process.env.SMTP_PORT) || 465;
  transport ||= nm.default.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, connectionTimeout: 15000, socketTimeout: 20000 });
  try { await transport.sendMail({ from: `"${fromName()}" <${fromEmail()}>`, to, subject, html, text }); }
  catch (err) { err.hint = hintFor('smtp', 0, err.message); throw err; }
}

async function log(entry) { try { await MailLog.create(entry); } catch { /* logging must never break an order */ } }

// Sends one email. Retries once on a temporary problem. Every attempt is saved in the mail log (admin > Dashboard).
// Addresses at example.com (our sample customers) are skipped on purpose.
export async function sendEmail(to, subject, html, { text, kind = 'email' } = {}) {
  const p = provider();
  if (/@example\.(com|org|net)$/i.test(String(to))) return { skipped: true };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(to))) throw new Error('Invalid email address: ' + to);
  if (p === 'none' || !fromEmail()) {
    const err = new Error(p === 'none' ? 'Email is not set up (no BREVO_API_KEY or SMTP settings)' : 'EMAIL_FROM is empty');
    await log({ to, subject, kind, ok: false, provider: p, error: err.message, hint: mailStatus().problems[0] || '' });
    throw err;
  }
  const body = text || plain(html);
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await (p === 'brevo' ? viaBrevo : viaSmtp)(to, subject, html, body);
      await log({ to, subject, kind, ok: true, provider: p });
      return { ok: true };
    } catch (e) {
      last = e;
      const temporary = !e.status || e.status === 429 || e.status >= 500;
      if (!temporary || e.hint) break; // a wrong key or sender will not fix itself
      await wait(900);
    }
  }
  await log({ to, subject, kind, ok: false, provider: p, error: String(last.message).slice(0, 300), hint: last.hint || '' });
  throw last;
}
export { log as logMail };

// ---------------------------------------------------------------------------------------------
// Looks
// ---------------------------------------------------------------------------------------------
export function layout({ title, intro = '', body = '', footer = '' }) {
  return `<!doctype html><html><body style="margin:0;background:#fdf8f6;font-family:Arial,Helvetica,sans-serif;color:#3d262c">
<div style="display:none;max-height:0;overflow:hidden">${esc(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fdf8f6;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(59,36,26,.08)">
<tr><td style="background:linear-gradient(120deg,#a5566a,#c9a14a);padding:22px 28px;color:#fff;font:700 26px Georgia,serif">Threadly.<span style="font:12px Arial;letter-spacing:.2em;margin-left:12px;opacity:.9">WEAR YOUR STORY</span></td></tr>
<tr><td style="padding:28px">${title ? `<h1 style="margin:0 0 14px;font:700 24px Georgia,serif;color:#3d262c">${esc(title)}</h1>` : ''}${body}</td></tr>
<tr><td style="padding:18px 28px;background:#f7e6e2;font-size:12px;color:#6b5a5a">${footer || `Threadly, women's clothing store. Cash on delivery across Pakistan.`}</td></tr>
</table></td></tr></table></body></html>`;
}
export const button = (label, url) => `<p style="margin:22px 0"><a href="${esc(url)}" style="background:#3d262c;color:#fff;padding:13px 28px;border-radius:30px;text-decoration:none;display:inline-block;font-weight:700">${esc(label)}</a></p>`;

// plain text from the admin becomes a simple branded email with an unsubscribe link and an open-tracking pixel
export function page(text, name, who, pixel) {
  const body = esc(text).split('{name}').join(esc(name)).replace(/\n/g, '<br>');
  const unsub = `${API_URL()}/api/unsubscribe?type=${who.type}&id=${who.id}&t=${token(who.id)}`;
  return layout({ body: `<div style="font-size:15px;line-height:1.7">${body}</div>${pixel ? `<img src="${esc(pixel)}" width="1" height="1" alt="">` : ''}`,
    footer: `Threadly. <a href="${esc(unsub)}" style="color:#a5566a">Unsubscribe</a>` });
}

const METHOD = { cod: 'Cash on delivery', card: 'Card', wallet: 'JazzCash / Easypaisa / Bank transfer', points: 'Loyalty points' };
const STAGES = {
  confirmed: (o) => ({ subject: `Order ${short(o)} confirmed`, title: 'Thank you, your order is confirmed',
    lead: o.paymentStatus === 'Paid' ? 'We received your payment. We are packing your order now.' : o.paymentMethod === 'wallet' ? 'We will check your transfer and then pack your order.' : 'We are packing your order. You pay when it arrives.' }),
  shipped: () => ({ subject: 'Your order is on its way', title: 'Your order has been shipped', lead: 'Your parcel is with the courier.' }),
  delivered: () => ({ subject: 'Your order was delivered', title: 'Delivered. We hope you love it!', lead: 'Your parcel has been delivered. If something is not right, you can ask for a return or exchange from My Orders.' }),
  cancelled: (o) => ({ subject: `Order ${short(o)} cancelled`, title: 'Your order was cancelled',
    lead: o.paymentStatus === 'Refund due' || o.paymentStatus === 'Refunded' ? 'Your payment will be refunded to you.' : 'If this was a mistake, please place a new order or contact us.' }),
  paid: (o) => ({ subject: `Payment received for order ${short(o)}`, title: 'Payment received', lead: 'Thank you. Your payment was received and your order is being prepared.' }),
};
const short = (o) => String(o._id).slice(-6).toUpperCase();

export function orderEmail(order, user, stage) {
  const s = (STAGES[stage] || STAGES.confirmed)(order);
  const rows = order.items.map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #efdcda">${esc(i.name)}<br><span style="color:#8a7d73;font-size:12px">${esc(i.size)}${i.color && i.color !== 'As shown' ? ' / ' + esc(i.color) : ''} &times; ${i.qty}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid #efdcda">${money(i.price * i.qty)}</td></tr>`).join('');
  const line = (k, v) => `<tr><td style="padding:3px 0;color:#6b5a5a">${k}</td><td align="right">${v}</td></tr>`;
  const track = order.trackingNumber ? `<p style="background:#fdf3f1;border-radius:12px;padding:12px 16px">Courier: <b>${esc(order.courier || 'Courier')}</b><br>Tracking number: <b>${esc(order.trackingNumber)}</b></p>` : '';
  const body = `<p style="font-size:15px;line-height:1.6">Hi ${esc(user.name)}, ${esc(s.lead)}</p>${track}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:10px 0">${rows}
${line('Delivery', order.deliveryFee ? money(order.deliveryFee) : 'Free')}${order.discount ? line('Discount', '- ' + money(order.discount)) : ''}
<tr><td style="padding-top:10px"><b>Total</b></td><td align="right" style="padding-top:10px;font-size:18px"><b>${money(order.total)}</b></td></tr></table>
<p style="font-size:13px;color:#6b5a5a">Payment: ${esc(METHOD[order.paymentMethod] || order.paymentMethod)} (${esc(order.paymentStatus)})<br>Deliver to: ${esc(order.name)}, ${esc(order.address)}, ${esc(order.city)}<br>Order number: <b>${short(order)}</b></p>
${button(stage === 'delivered' ? 'Rate your purchase' : 'View my order', `${clientUrl()}/orders/${order._id}`)}`;
  const html = layout({ title: s.title, intro: s.lead, body });
  return { subject: s.subject, html, text: plain(html) };
}

export async function sendWelcome(user) {
  try {
    const code = process.env.WELCOME_CODE;
    const html = layout({ title: `Welcome to Threadly, ${user.name}!`, intro: 'Wear your story.',
      body: `<p style="font-size:15px;line-height:1.7">We are happy to have you. Browse stitched, unstitched and modest wear, ask our AI Stylist for ideas, and pay by card or cash on delivery.</p>${code ? `<p style="background:#fdf3f1;border:2px dashed #a5566a;border-radius:14px;padding:14px;text-align:center;font-size:18px">Use code <b>${esc(code)}</b> on your first order</p>` : ''}${button('Start shopping', clientUrl())}` });
    await sendEmail(user.email, 'Welcome to Threadly', html, { kind: 'welcome' });
  } catch (e) { console.error('Welcome email:', e.message); }
}

// Account emails (password reset, verification): one button, no unsubscribe link because the customer asked for them
export async function sendAction(to, subject, text, label, link) {
  const html = layout({ title: subject, body: `<p style="font-size:15px;line-height:1.7">${esc(text)}</p>${button(label, link)}<p style="font-size:12px;color:#777">If the button does not work, copy this link:<br>${esc(link)}</p>` });
  await sendEmail(to, subject, html, { kind: 'account' });
}
