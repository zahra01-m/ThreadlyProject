import { User } from './models.js';
import { sendEmail, orderEmail, layout, button, esc, clientUrl, logMail } from './mail.js';

const whatsappReady = () => Boolean(process.env.TWILIO_SID && process.env.TWILIO_TOKEN && process.env.TWILIO_WHATSAPP_FROM);

async function whatsapp(phone, text) {
  if (!whatsappReady()) return; // not set up: skip quietly (it is optional)
  const { TWILIO_SID, TWILIO_TOKEN, TWILIO_WHATSAPP_FROM } = process.env;
  const number = String(phone).replace(/[\s-]/g, '').replace(/^0/, '+92'); // 0300... becomes +92300...
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64') },
    body: new URLSearchParams({ From: TWILIO_WHATSAPP_FROM, To: `whatsapp:${number}`, Body: text }),
  });
  const ok = res.ok, raw = ok ? '' : await res.text();
  await logMail({ to: number, subject: text.slice(0, 80), kind: 'whatsapp', ok, provider: 'twilio', error: ok ? undefined : raw.slice(0, 300),
    hint: ok ? undefined : 'WhatsApp sandbox only messages numbers that first sent the join code to the Twilio number.' });
  if (!ok) throw new Error('WhatsApp: ' + raw);
}
const report = (results) => results.forEach((r) => r.status === 'rejected' && console.error('Notify:', r.reason.message));

// A failed message is only logged, so it never cancels an order
export async function notify(order, stage) {
  try {
    const user = await User.findById(order.user);
    if (!user) return;
    const mail = orderEmail(order, user, stage);
    const short = String(order._id).slice(-6);
    const text = `Hi ${user.name}, your Threadly order ${short} is ${stage}. Total: PKR ${order.total}.${order.trackingNumber ? ` Tracking: ${order.courier || 'courier'} ${order.trackingNumber}.` : ''}`;
    report(await Promise.allSettled([
      sendEmail(user.email, mail.subject, mail.html, { text: mail.text, kind: `order-${stage}` }),
      whatsapp(order.phone, text),
    ]));
  } catch (e) { console.error('Notify error:', e.message); }
}

// A free-text message (used for return and exchange updates)
export async function notifyText(order, subject, text) {
  try {
    const user = await User.findById(order.user);
    if (!user) return;
    const html = layout({ title: subject, body: `<p style="font-size:15px;line-height:1.7">Hi ${esc(user.name)}, ${esc(text)}</p>${button('View my orders', `${clientUrl()}/orders`)}` });
    report(await Promise.allSettled([
      sendEmail(user.email, subject, html, { kind: 'return' }),
      whatsapp(order.phone, `Hi ${user.name}, ${text}`),
    ]));
  } catch (e) { console.error('Notify error:', e.message); }
}

// The shop owner gets an email for every new order (set ADMIN_EMAIL in backend/.env)
export async function notifyAdmin(order) {
  const to = process.env.ADMIN_EMAIL;
  if (!to) return;
  try {
    const rows = order.items.map((i) => `${esc(i.name)} (${esc(i.size)}) x${i.qty}`).join('<br>');
    const html = layout({ title: `New order ${String(order._id).slice(-6).toUpperCase()}`, body: `<p style="font-size:15px;line-height:1.7">${rows}<br><br><b>PKR ${order.total}</b> | ${esc(order.paymentMethod)} (${esc(order.paymentStatus)})<br>${esc(order.name)}, ${esc(order.phone)}, ${esc(order.city)}</p>${button('Open admin orders', `${clientUrl()}/admin/orders`)}` });
    await sendEmail(to, `New order PKR ${order.total} from ${order.city}`, html, { kind: 'admin-alert' });
  } catch (e) { console.error('Admin alert:', e.message); }
}
