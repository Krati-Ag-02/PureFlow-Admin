import { Link } from 'react-router-dom';
import { ShoppingCart, Clock, CheckCircle2, Users, UserCheck, Wrench, IndianRupee } from 'lucide-react';
import { useData } from '../data';
import { computeStats } from '../lib/stats';
import { fmtDateTime, inr } from '../lib/format';
import { PageHead, Pill, Spinner, Empty } from '../ui';

export default function Dashboard() {
  const d = useData();
  if (!d.ready) return <Spinner />;
  const s = computeStats(d);
  const cards = [
    ['Total orders', s.totalOrders, ShoppingCart, '/orders'], ['Pending orders', s.pendingOrders, Clock, '/orders'],
    ['Completed orders', s.completedOrders, CheckCircle2, '/orders'], ['Total customers', s.totalCustomers, Users, '/customers'],
    ['Pending dealer applications', s.pendingDealers, UserCheck, '/dealers'], ['Service requests', s.totalServices, Wrench, '/services'],
    ['Revenue (delivered)', inr(s.revenue), IndianRupee, '/orders'],
  ];
  const recent = [...d.orders].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 6);
  return (
    <>
      <PageHead title="Dashboard" sub="Live numbers from your store" />
      <div className="stats">
        {cards.map(([label, value, Icon, to]) => (
          <Link to={to} key={label} className="card stat" style={{ textDecoration: 'none', color: 'inherit' }}>
            <span className="ic"><Icon size={22} /></span>
            <div><b data-testid={`stat-${label}`}>{value}</b><span className="muted small">{label}</span></div>
          </Link>
        ))}
      </div>
      <div className="card">
        <div className="row between" style={{ marginBottom: 10 }}><h2>Recent orders</h2><Link to="/orders" className="small" style={{ color: 'var(--teal-d)', fontWeight: 700 }}>View all</Link></div>
        {recent.length === 0 ? <Empty title="No orders yet" text="Orders placed in the mobile app will show up here instantly." /> : (
          <div className="table-wrap" style={{ boxShadow: 'none' }}><table><tbody>
            {recent.map((o) => (
              <tr key={o.id}><td><b>{o.orderNumber}</b></td><td>{o.customerSnapshot?.name}</td><td className="muted">{fmtDateTime(o.createdAt)}</td><td>{inr(o.total)}</td><td><Pill status={o.status} /></td></tr>
            ))}
          </tbody></table></div>
        )}
      </div>
    </>
  );
}
