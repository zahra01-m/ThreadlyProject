'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

export default function Customers() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/api/admin/customers').then(setList).catch((e) => setMsg(e.message)); }, []);
  const shown = list.filter((c) => (c.name + c.email).toLowerCase().includes(q.toLowerCase()));
  return (<>
    <h1>Customers ({list.length})</h1><p>{msg}</p>
    <input placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
    <div style={{ overflowX: 'auto' }}><table cellPadding="8">
      <thead><tr><th>Name</th><th>Email</th><th>Orders</th><th>Spent (PKR)</th><th>Points</th><th>Last order</th><th>Segment</th></tr></thead>
      <tbody>{shown.map((c) => <tr key={c._id}><td>{c.name}</td><td>{c.email}</td><td>{c.orders}</td><td>{c.spent}</td>
        <td>{c.points || 0}</td><td>{c.last ? new Date(c.last).toLocaleDateString() : '-'}</td><td>{c.segment}</td></tr>)}</tbody>
    </table></div>
  </>);
}
