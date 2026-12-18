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
