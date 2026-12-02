import { useMemo, useState } from 'react';
import { Search, Package } from 'lucide-react';
import { db } from '../lib/db';
import { useData } from '../data';
import { ORDER_STATUSES } from '../lib/stats';
import { fmtDateTime, inr, payLabel } from '../lib/format';
import { Empty, Modal, PageHead, Pill, Spinner, useToast } from '../ui';

export default function Orders() {
  const d = useData();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [kind, setKind] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();

  const list = useMemo(() => (d.orders || [])
    .filter((o) => (status === 'all' || o.status === status) && (kind === 'all' || o.userRole === kind)
      && (o.orderNumber + (o.customerSnapshot?.name || '') + (o.customerSnapshot?.email || '')).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)), [d.orders, q, status, kind]);

  if (!d.ready) return <Spinner />;
  const open = d.orders.find((o) => o.id === openId);

  const change = async (st) => {
    setBusy(true);
    try { await db.updateOrderStatus(open, st); show(`Order marked ${st}`); }
    catch { show('Could not update the status. Check your connection.'); }
    setBusy(false);
  };

  return (
    <>
      <PageHead title="Orders" sub={`${d.orders.length} total`} />
      <div className="row wrap" style={{ marginBottom: 14 }}>
        <div className="search"><Search size={16} /><input className="input" placeholder="Search order number, name or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input" style={{ width: 160 }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input" style={{ width: 160 }} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Filter by buyer type">
          <option value="all">Customers + dealers</option><option value="customer">Customers</option><option value="dealer">Dealers</option>
        </select>
      </div>
      {list.length === 0 ? <div className="card"><Empty icon={Package} title="No orders found" text={d.orders.length ? 'Try a different search or filter.' : 'New orders from the mobile app appear here automatically.'} /></div> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Order</th><th>Customer</th><th>Type</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>{list.map((o) => (
            <tr key={o.id} className="click" onClick={() => setOpenId(o.id)}>
              <td><b>{o.orderNumber}</b></td><td>{o.customerSnapshot?.name}<div className="muted small">{o.customerSnapshot?.email}</div></td>
              <td style={{ textTransform: 'capitalize' }}>{o.userRole}</td>
              <td className="muted">{fmtDateTime(o.createdAt)}</td><td><b>{inr(o.total)}</b></td><td><Pill status={o.status} /></td>
            </tr>))}
          </tbody></table></div>
      )}
      {open && (
        <Modal title={`Order ${open.orderNumber}`} onClose={() => setOpenId(null)} wide>
          <div className="row between wrap"><Pill status={open.status} /><span className="muted small">{fmtDateTime(open.createdAt)}</span></div>
          <h3 style={{ marginTop: 16 }}>Customer</h3>
          <dl className="kv">
            <dt>Name</dt><dd>{open.customerSnapshot?.name}</dd><dt>Email</dt><dd>{open.customerSnapshot?.email}</dd>
            <dt>Phone</dt><dd>{open.customerSnapshot?.phone || open.address?.phone}</dd><dt>Buyer type</dt><dd style={{ textTransform: 'capitalize' }}>{open.userRole}</dd>
            <dt>Deliver to</dt><dd>{open.address?.name}, {open.address?.line}, {open.address?.city} {open.address?.pin}</dd>
            <dt>Payment</dt><dd>{payLabel(open)} ({open.paymentStatus === 'paid_demo' ? 'paid, demo' : open.paymentStatus}){open.paymentReference ? ` · ${open.paymentReference}` : ''}</dd>
          </dl>
          <h3 style={{ marginTop: 16 }}>Items</h3>
          <div className="table-wrap" style={{ boxShadow: 'none', border: '1px solid var(--line)', marginTop: 8 }}><table style={{ minWidth: 0 }}>
            <thead><tr><th>Product</th><th>Qty</th><th className="right">Price</th><th className="right">Subtotal</th></tr></thead>
            <tbody>{open.items?.map((i) => <tr key={i.productId}><td>{i.name}</td><td>{i.qty}</td><td className="right">{inr(i.unitPrice)}</td><td className="right">{inr(i.unitPrice * i.qty)}</td></tr>)}</tbody>
          </table></div>
          <dl className="kv" style={{ gridTemplateColumns: '1fr auto', marginTop: 12 }}>
            <dt>Subtotal</dt><dd>{inr(open.subtotal)}</dd><dt>Delivery</dt><dd>{open.shipping ? inr(open.shipping) : 'Free'}</dd><dt><b>Total</b></dt><dd style={{ fontSize: 17 }}>{inr(open.total)}</dd>
          </dl>
          <h3 style={{ marginTop: 16, marginBottom: 8 }}>Update status</h3>
          <div className="timeline">
            {ORDER_STATUSES.map((s) => (
              <button key={s} className={`btn sm ${open.status === s ? 'navy' : ''} ${s === 'cancelled' ? 'danger' : ''}`} disabled={busy || open.status === s} onClick={() => change(s)}>{s}</button>
            ))}
          </div>
          {open.statusHistory?.length > 0 && (
            <p className="muted small" style={{ marginTop: 12 }}>History: {open.statusHistory.map((h) => `${h.status} (${fmtDateTime(h.at)})`).join(' → ')}</p>
          )}
        </Modal>
      )}
      {toast}
    </>
  );
}
