'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

const SEGMENTS = [['prospect', 'Prospects: signed up, no order yet'], ['new', 'New: first order in last 30 days'],
  ['repeat', 'Repeat: 2 or more orders'], ['inactive', 'Inactive: no order in 60 days'], ['newsletter', 'Newsletter subscribers']];
const pct = (a, b) => (b ? Math.round(100 * a / b) : 0) + '%';

export default function Campaigns() {
  const [counts, setCounts] = useState({});
  const [list, setList] = useState([]);
  const [minutes, setMinutes] = useState(1440);
  const [idle, setIdle] = useState(null);
  const [msg, setMsg] = useState('');
  const load = () => {
    api('/api/admin/segments').then(setCounts).catch((e) => setMsg(e.message));
    api('/api/admin/campaigns').then(setList).catch((e) => setMsg(e.message));
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { api(`/api/admin/abandoned?minutes=${minutes}`).then((r) => setIdle(r.count)).catch(() => {}); }, [minutes]);

  async function send(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (!window.confirm('Send this campaign now?')) return;
    try { const r = await api('/api/admin/campaigns', 'POST', f); e.target.reset(); setMsg(`Sending to ${r.recipients} people...`); setTimeout(load, 4000); }
    catch (err) { setMsg(err.message); }
  }
  const remind = () => api('/api/admin/abandoned/send', 'POST', { minutes: Number(minutes) })
    .then((r) => { setMsg(`Reminders sent: ${r.sent}`); setMinutes(Number(minutes)); }).catch((e) => setMsg(e.message));

  return (<>
    <h1>Campaigns</h1><p>{msg}</p>
    <div className="grid">{SEGMENTS.map(([k, label]) => <div className="card" key={k}><small>{label}</small><h2 style={{ margin: 0 }}>{counts[k] ?? '...'}</h2></div>)}</div>
    <h2>New campaign</h2>
    <form onSubmit={send}>
      <input name="name" placeholder="Campaign name" required />{' '}
      <select name="segment">{SEGMENTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select><br />
      <input name="subject" placeholder="Subject line (A)" size="40" required /><br />
      <input name="subjectB" placeholder="Subject line (B), optional, for an A/B test" size="40" /><br />
      <textarea name="body" rows="6" cols="50" required placeholder={'Hi {name},\n\nWrite your message. Use {name} for the customer name.'} /><br />
      <button>Send campaign</button>
    </form>
    <p>Up to 100 people per campaign. Unsubscribed people are never emailed. With two subjects, people are split half and half.</p>
    <h2>Results</h2>
    {list.map((c) => <div className="card" key={c._id}>
      <b>{c.name}</b> ({c.segment}), {new Date(c.sentAt).toLocaleString()}
      {Object.entries(c.results).map(([v, r]) => <p key={v}>
        Version {v}: {v === 'A' ? c.subject : c.subjectB}<br />
        Sent {r.sent} | Opened {r.opened} ({pct(r.opened, r.sent)}) | Bought within 7 days {r.bought} ({pct(r.bought, r.sent)})</p>)}
    </div>)}
    <p>Opens are counted when the email image loads, so they are approximate (they work only if API_URL is a public address).</p>
    <h2>Abandoned carts</h2>
    <p>Carts of logged-in customers with items and no change for
      {' '}<input type="number" min="1" style={{ width: 90 }} value={minutes} onChange={(e) => setMinutes(e.target.value)} /> minutes: <b>{idle ?? '...'}</b></p>
    <button onClick={remind}>Send reminders now</button>
    <p>One reminder per cart. 1440 minutes = 24 hours. To send them automatically every hour set AUTO_ABANDONED=on in .env (the server must stay running).</p>
  </>);
}
