'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { CountUp } from '../motion';
import { SampleData } from '../sample-data';
import SystemCheck from './system-check';

const short = (v) => v >= 1000 ? (v / 1000).toFixed(1).replace('.0', '') + 'k' : String(v);

function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 700 / data.length;
  return (
    <svg viewBox="0 0 700 220" style={{ width: '100%' }} role="img" aria-label="Sales per day">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9a14a" /><stop offset="1" stopColor="#a5566a" /></linearGradient></defs>
      {data.map((d, i) => {
        const h = (d.value / max) * 150;
        return <g key={d.label}>
          <rect className="bar" style={{ animationDelay: `${i * 50}ms` }} x={i * w + 6} y={180 - h} width={w - 12} height={Math.max(h, 2)} rx="5" fill="url(#g)"><title>{d.label}: PKR {d.value}</title></rect>
          <text x={i * w + w / 2} y={172 - h} fontSize="11" textAnchor="middle">{d.value ? short(d.value) : ''}</text>
          <text x={i * w + w / 2} y={198} fontSize="11" textAnchor="middle">{d.label.slice(5)}</text>
        </g>;
      })}
    </svg>
  );
}

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState('');
  const [ready, setReady] = useState(false);
  const refresh = () => api('/api/admin/stats').then((d) => { setS(d); setTimeout(() => setReady(true), 80); }).catch((e) => setMsg(e.message));
  useEffect(() => { refresh(); }, []);
  if (!s) return <div className="grid">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ aspectRatio: '3/1' }} />)}<p>{msg}</p></div>;
  const totalStatus = s.byStatus.reduce((t, x) => t + x.value, 0) || 1;
  const cards = [['💰', 'Sales (not cancelled)', s.revenue, 'PKR '], ['📦', 'Orders', s.orders], ['🧾', 'Average order', s.average, 'PKR '],
    ['👥', 'Customers', s.customers], ['🔁', 'Repeat buyers', s.repeatRate, '', '%'], ['👗', 'Products', s.products]];
  return (<>
    <h1>Dashboard</h1>
    <div className="grid">{cards.map(([icon, k, v, pre, suf]) => (
      <div className="card stat" key={k}><span className="ico">{icon}</span><div><small>{k}</small><h2 style={{ margin: 0 }}><CountUp value={v} prefix={pre} suffix={suf} /></h2></div></div>))}</div>
    <h2>Sales, last 14 days (PKR)</h2>
    <div className="card"><Bars data={s.days} /></div>
    <div className="grid" style={{ marginTop: 20 }}>
      <div className="card"><h3>Orders by status</h3>
        {s.byStatus.map((x) => <div key={x.label} style={{ marginBottom: 10 }}><span className={`pill ${x.label}`}>{x.label}</span> {x.value}
          <div className="track"><div className="fill" style={{ width: ready ? `${100 * x.value / totalStatus}%` : 0 }} /></div></div>)}
      </div>
      <div className="card"><h3>Top products</h3>
        {s.top.length ? s.top.map((p, i) => <p key={p._id}><b>{i + 1}.</b> {p._id}: {p.qty} sold (PKR {p.revenue})</p>) : <p>No sales yet</p>}</div>
      <div className="card"><h3>Low stock (3 or fewer)</h3>
        {s.low.length ? s.low.map((p, i) => <p key={i}>{p.name} ({p.size}): <span className="pill Cancelled">{p.stock} left</span></p>) : <p>All good ✓</p>}</div>
    </div>
    <div className="grid" style={{ marginTop: 20 }}>
      <div className="card"><SampleData onChange={refresh} /></div>
      <div className="card"><SystemCheck /></div>
    </div>
  </>);
}
