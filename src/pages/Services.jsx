import { useState } from 'react';
import { Wrench } from 'lucide-react';
import { db } from '../lib/db';
import { useData } from '../data';
import { SERVICE_STATUSES } from '../lib/stats';
import { fmtDateTime } from '../lib/format';
import { Empty, Modal, PageHead, Pill, Spinner, useToast } from '../ui';

export default function Services() {
  const d = useData();
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [toast, show] = useToast();
  if (!d.ready) return <Spinner />;
  const rows = [...d.services].filter((s) => filter === 'all' || s.status === filter).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const open = d.services.find((s) => s.id === openId);
  const change = async (st) => { try { await db.updateServiceStatus(open, st); show(`Marked ${st}`); } catch { show('Could not update the status.'); } };
  return (
    <>
      <PageHead title="Service requests" sub={`${d.services.length} total`} />
      <select className="input" style={{ width: 180, marginBottom: 14 }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
        <option value="all">All statuses</option>{SERVICE_STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
      {rows.length === 0 ? <div className="card"><Empty icon={Wrench} title="No service requests" text="Bookings from the mobile app appear here automatically." /></div> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Type</th><th>Customer</th><th>Product</th><th>Preferred date</th><th>Status</th></tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s.id} className="click" onClick={() => setOpenId(s.id)}>
              <td><b>{s.type}</b></td><td>{s.customerSnapshot?.name}<div className="muted small">{s.customerSnapshot?.phone}</div></td>
              <td>{s.productName}</td><td>{s.preferredDate}</td><td><Pill status={s.status} /></td>
            </tr>))}
          </tbody></table></div>
      )}
      {open && (
        <Modal title={`${open.type} request`} onClose={() => setOpenId(null)}>
          <Pill status={open.status} />
          <dl className="kv">
            <dt>Customer</dt><dd>{open.customerSnapshot?.name}</dd><dt>Email</dt><dd>{open.customerSnapshot?.email}</dd><dt>Phone</dt><dd>{open.customerSnapshot?.phone || '-'}</dd>
            <dt>Product</dt><dd>{open.productName}</dd><dt>Preferred date</dt><dd>{open.preferredDate}</dd><dt>Address</dt><dd>{open.address}</dd>
            <dt>Notes</dt><dd>{open.notes || '-'}</dd><dt>Requested</dt><dd>{fmtDateTime(open.createdAt)}</dd>
          </dl>
          <h3 style={{ margin: '14px 0 8px' }}>Update status</h3>
          <div className="timeline">{SERVICE_STATUSES.map((s) => <button key={s} className={`btn sm ${open.status === s ? 'navy' : ''} ${s === 'cancelled' ? 'danger' : ''}`} disabled={open.status === s} onClick={() => change(s)}>{s}</button>)}</div>
        </Modal>
      )}
      {toast}
    </>
  );
}
