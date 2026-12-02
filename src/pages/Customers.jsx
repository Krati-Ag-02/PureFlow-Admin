import { useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { useData } from '../data';
import { fmtDate, inr } from '../lib/format';
import { Empty, PageHead, Spinner } from '../ui';

export default function Customers() {
  const d = useData();
  const [q, setQ] = useState('');
  const rows = useMemo(() => (d.users || []).filter((u) => u.role === 'customer').map((u) => {
    const mine = (d.orders || []).filter((o) => o.userId === u.id);
    return { ...u, orderCount: mine.length, spent: mine.filter((o) => o.status !== 'cancelled').reduce((n, o) => n + (o.total || 0), 0) };
  }).filter((u) => ((u.name || '') + (u.email || '') + (u.phone || '')).toLowerCase().includes(q.toLowerCase())), [d.users, d.orders, q]);
  if (!d.ready) return <Spinner />;
  return (
    <>
      <PageHead title="Customers" sub={`${rows.length} shown`} />
      <div className="search" style={{ marginBottom: 14 }}><Search size={16} /><input className="input" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {rows.length === 0 ? <div className="card"><Empty icon={Users} title="No customers found" text="Customers appear here after they register in the mobile app." /></div> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Orders</th><th>Spent</th></tr></thead>
          <tbody>{rows.map((u) => <tr key={u.id}><td><b>{u.name}</b></td><td>{u.email}</td><td>{u.phone}</td><td className="muted">{fmtDate(u.createdAt)}</td><td>{u.orderCount}</td><td>{inr(u.spent)}</td></tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}
