import crypto from 'node:crypto';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const API_URL = () => process.env.API_URL || 'http://localhost:5000';
export const token = (id) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(String(id)).digest('hex').slice(0, 24);

export async function sendEmail(to, subject, html) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'Threadly', email: process.env.EMAIL_FROM }, to: [{ email: to }], subject, htmlContent: html }),
  });
  if (!res.ok) throw new Error('Email: ' + await res.text());
}

// plain text from the admin becomes a simple HTML email with an unsubscribe link and an open-tracking pixel
export function page(text, name, who, pixel) {
  const body = esc(text).split('{name}').join(esc(name)).replace(/\n/g, '<br>');
  const unsub = `${API_URL()}/api/unsubscribe?type=${who.type}&id=${who.id}&t=${token(who.id)}`;
  return `<div style="font-family:Arial,sans-serif;max-width:560px">${body}<hr><p style="font-size:12px;color:#777">Threadly. <a href="${unsub}">Unsubscribe</a></p>${pixel ? `<img src="${pixel}" width="1" height="1" alt="">` : ''}</div>`;
}

export async function sendWelcome(user) {
  try {
    const code = process.env.WELCOME_CODE;
    const text = `Hi {name},\n\nWelcome to Threadly. Wear your story.\n${code ? `\nUse code ${code} on your first order.\n` : ''}\nHappy shopping!`;
    await sendEmail(user.email, 'Welcome to Threadly', page(text, user.name, { type: 'user', id: user._id }));
  } catch (e) { console.error(e.message); }
}

export const clientUrl = () => String(process.env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim();

// Account emails (password reset, verification): one button, no unsubscribe link because the customer asked for them
export async function sendAction(to, subject, text, label, link) {
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px"><p>${esc(text)}</p>`
    + `<p><a href="${esc(link)}" style="background:#111;color:#fff;padding:12px 22px;border-radius:24px;text-decoration:none;display:inline-block">${esc(label)}</a></p>`
    + `<p style="font-size:12px;color:#777">If the button does not work, copy this link:<br>${esc(link)}</p></div>`;
  await sendEmail(to, subject, html);
}
