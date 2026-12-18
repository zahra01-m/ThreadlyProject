import { User } from './models.js';

async function email(to, subject, text) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'Threadly', email: process.env.EMAIL_FROM },
      to: [{ email: to }], subject, textContent: text }),
  });
  if (!res.ok) throw new Error('Email: ' + await res.text());
}

async function whatsapp(phone, text) {
  const { TWILIO_SID, TWILIO_TOKEN, TWILIO_WHATSAPP_FROM } = process.env;
  const number = String(phone).replace(/[\s-]/g, '').replace(/^0/, '+92'); // 0300... becomes +92300...
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64') },
    body: new URLSearchParams({ From: TWILIO_WHATSAPP_FROM, To: `whatsapp:${number}`, Body: text }),
  });
  if (!res.ok) throw new Error('WhatsApp: ' + await res.text());
}

// A failed message is only logged, so it never cancels an order
export async function notify(order, stage) {
  try {
    const user = await User.findById(order.user);
    const text = `Hi ${user.name}, your Threadly order ${String(order._id).slice(-6)} is ${stage}. Total: PKR ${order.total}.${order.trackingNumber ? ` Tracking: ${order.courier || 'courier'} ${order.trackingNumber}.` : ''}`;
    const results = await Promise.allSettled([
      email(user.email, `Your order is ${stage}`, text),
      whatsapp(order.phone, text),
    ]);
    results.forEach((r) => r.status === 'rejected' && console.error(r.reason.message));
  } catch (e) { console.error('Notify error:', e.message); }
}

// A free-text message (used for return and exchange updates)
export async function notifyText(order, subject, text) {
  try {
    const user = await User.findById(order.user);
    const results = await Promise.allSettled([
      email(user.email, subject, `Hi ${user.name}, ${text}`),
      whatsapp(order.phone, `Hi ${user.name}, ${text}`),
    ]);
    results.forEach((r) => r.status === 'rejected' && console.error(r.reason.message));
  } catch (e) { console.error('Notify error:', e.message); }
}
