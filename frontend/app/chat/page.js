'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { api, getCart, saveCart } from '../../lib/api';
import { track } from '../../lib/track';
import { productPath } from '../../lib/seo';
import { toast } from '../../lib/toast';

const CHIPS = ['A blue kurta under 5,000 for Eid', 'Something warm for winter', 'A formal 3-piece for a wedding'];

export default function Chat() {
  const { t } = useTranslation();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  async function send(raw) {
    const message = raw.trim();
    if (!message || busy) return;
    setText(''); setBusy(true);
    setMessages((m) => [...m, { from: 'me', reply: message }]);
    const history = messages.filter((m) => !m.error).slice(-6).map((m) => ({ from: m.from, text: m.reply })); // lets the stylist remember the chat
    while (history.at(-1)?.from === 'me') history.pop(); // after "Try again" the old question may still be listed
    try { const d = await api('/api/ai/chat', 'POST', { message, history }); setMessages((m) => [...m, { from: 'bot', ...d }]); }
    catch (err) { setMessages((m) => [...m, { from: 'bot', error: true, retry: message, reply: err.message === 'Failed to fetch' ? t('Cannot reach the server. Check your internet and try again.') : err.message }]); }
    setBusy(false);
  }
  function add(p, v) {
    const cart = getCart();
    const old = cart.find((i) => i.product === p._id && i.size === v.size && i.color === v.color);
    if (old) old.qty += 1;
    else cart.push({ product: p._id, name: p.name, price: p.price, image: p.image, size: v.size, color: v.color, qty: 1 });
    saveCart(cart);
    track('add_to_cart', { id: p._id, name: p.name, value: p.price });
    toast(t('Added to cart'));
  }
  return (
    <div className="chat">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>{t('AI Shopping Assistant')}</h1>
        {messages.length > 0 && <button className="ghost" onClick={() => setMessages([])}>{t('New chat')}</button>}
      </div>
      <div className="bubble-row bot"><span className="avatar">✨</span><div className="msg bot">{t('Ask me anything about our clothes')}</div></div>
      {!messages.length && <div className="chips">{CHIPS.map((c) => <button key={c} className="chip" onClick={() => send(t(c))}>{t(c)}</button>)}</div>}
      {messages.map((m, n) => (
        <div key={n}>
          <div className={`bubble-row ${m.from}`}>{m.from === 'bot' && <span className="avatar">✨</span>}<div className={`msg ${m.from}`}>{m.reply}
            {m.error && <><br /><button className="chip" onClick={() => { setMessages((x) => x.filter((_, k) => k !== n && k !== n - 1)); send(m.retry); }}>↻ {t('Try again')}</button></>}</div></div>
          {m.products?.length > 0 && <div className="chat-products">{m.products.map((p) => (
            <div className="card mini" key={p._id}>
              <Link href={productPath(p)}>{p.image ? <img src={p.image} alt={p.name} /> : <div className="ph">{p.name[0]}</div>}<h4>{p.name}</h4></Link>
              <span className="price">PKR {p.price}</span>
              <div className="chips">{p.variants.filter((v) => v.stock > 0).map((v) => (
                <button key={v._id} className="chip" onClick={() => add(p, v)}>+ {v.size}</button>))}</div>
            </div>))}</div>}
        </div>
      ))}
      {busy && <div className="bubble-row bot"><span className="avatar">✨</span><div className="msg bot typing"><i /><i /><i /></div></div>}
      <div ref={end} />
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input aria-label={t('What are you looking for?')} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={t('What are you looking for?')} />
        <button disabled={busy || !text.trim()}>{t('Send')}</button>
      </form>
    </div>
  );
}
