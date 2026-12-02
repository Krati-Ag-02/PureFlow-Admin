import { useState } from 'react';
import { UserCheck } from 'lucide-react';
import { db } from '../lib/db';
import { useData } from '../data';
import { fmtDate } from '../lib/format';
import { Empty, Field, Modal, PageHead, Pill, Spinner, useToast } from '../ui';

const TABS = [['pending', 'Applications'], ['approved', 'Approved'], ['rejected', 'Rejected']];

export default function Dealers({ adminUid }) {
  const d = useData();
  const [tab, setTab] = useState('pending');
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [toast, show] = useToast();
  if (!d.ready) return <Spinner />;
  const rows = d.applications.filter((a) => a.status === tab);

  const act = async (a, status, why) => {
    setBusy(a.id);
    try { await db.setDealerStatus(a, status, adminUid, why); show(status === 'approved' ? `${a.businessName} approved. Wholesale access is now active.` : `${a.businessName} rejected.`); }
    catch { show('Could not update the dealer. Check your connection and admin access.'); }
    setBusy(''); setRejecting(null); setReason('');
  };

  return (
    <>
      <PageHead title="Dealers" sub="Approve dealers to unlock wholesale prices" />
      <div className="tabs">{TABS.map(([k, label]) => <button key={k} className={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{label} ({d.applications.filter((a) => a.status === k).length})</button>)}</div>
      {rows.length === 0 ? <div className="card"><Empty icon={UserCheck} title={`No ${tab === 'pending' ? 'pending applications' : tab + ' dealers'}`} text="Dealers who register in the mobile app appear here." /></div> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Business</th><th>Contact</th><th>GSTIN</th><th>Applied</th><th>Status</th><th></th></tr></thead>
          <tbody>{rows.map((a) => (
            <tr key={a.id}>
              <td><b>{a.businessName}</b></td><td>{a.name}<div className="muted small">{a.email} · {a.phone}</div></td>
              <td>{a.gstin || '-'}</td><td className="muted">{fmtDate(a.createdAt)}</td>
              <td><Pill status={a.status} />{a.rejectionReason && <div className="muted small">{a.rejectionReason}</div>}</td>
              <td className="right" style={{ whiteSpace: 'nowrap' }}>
                {a.status !== 'approved' && <button className="btn sm ok" disabled={busy === a.id} onClick={() => act(a, 'approved')}>Approve</button>}{' '}
                {a.status !== 'rejected' && <button className="btn sm danger" disabled={busy === a.id} onClick={() => setRejecting(a)}>Reject</button>}
              </td>
            </tr>))}
          </tbody></table></div>
      )}
      {rejecting && (
        <Modal title={`Reject ${rejecting.businessName}?`} onClose={() => setRejecting(null)}>
          <Field label="Reason (shown in the admin record)"><textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => setRejecting(null)}>Cancel</button><button className="btn danger" onClick={() => act(rejecting, 'rejected', reason.trim())}>Reject dealer</button></div>
        </Modal>
      )}
      {toast}
    </>
  );
}
