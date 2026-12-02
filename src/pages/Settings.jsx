import { useEffect, useState } from 'react';
import { Database, Share2 } from 'lucide-react';
import { db } from '../lib/db';
import { useData } from '../data';
import { fmtDateTime } from '../lib/format';
import { Field, PageHead, Pill, Spinner, useToast } from '../ui';

export default function Settings() {
  const d = useData();
  const [f, setF] = useState({ storeName: 'PureFlow', contact: '', shippingFee: 99, freeShippingThreshold: 999 });
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, show] = useToast();
  useEffect(() => { if (d.settings) setF((x) => ({ ...x, ...d.settings })); }, [d.settings]);
  if (!d.ready) return <Spinner />;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async () => {
    if (!(Number(f.shippingFee) >= 0) || !(Number(f.freeShippingThreshold) >= 0)) return show('Delivery fee and free-delivery amount must be 0 or more.');
    setSaving(true);
    try { await db.saveSettings({ ...f, shippingFee: Number(f.shippingFee), freeShippingThreshold: Number(f.freeShippingThreshold) }); show('Settings saved'); }
    catch { show('Could not save settings.'); }
    setSaving(false);
  };
  const seed = async () => {
    if (!window.confirm('Load 53 sample products with wholesale prices? Existing products with the same IDs will be overwritten.')) return;
    setSeeding(true);
    try { const n = await db.seedCatalogue(); show(`Loaded ${n} products`); } catch { show('Could not load the catalogue. Check that your account is an admin.'); }
    setSeeding(false);
  };

  return (
    <>
      <PageHead title="Settings" sub="Store details and tools" />
      <div className="card" style={{ maxWidth: 640, marginBottom: 18 }}>
        <h2 style={{ marginBottom: 14 }}>Store</h2>
        <div className="grid2">
          <Field label="Store name"><input className="input" value={f.storeName} onChange={set('storeName')} /></Field>
          <Field label="Support contact"><input className="input" value={f.contact} onChange={set('contact')} /></Field>
          <Field label="Delivery fee (₹)"><input className="input" type="number" value={f.shippingFee} onChange={set('shippingFee')} /></Field>
          <Field label="Free delivery above (₹)"><input className="input" type="number" value={f.freeShippingThreshold} onChange={set('freeShippingThreshold')} /></Field>
        </div>
        <button className="btn primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
      </div>
      <div className="card" style={{ maxWidth: 640, marginBottom: 18 }}>
        <h2 style={{ marginBottom: 6 }}>Sample catalogue</h2>
        <p className="muted" style={{ marginTop: 0 }}>Currently {d.products.length} products in the shop. Load the 53 PureFlow demo products with wholesale prices in one click.</p>
        <button className="btn navy" onClick={seed} disabled={seeding}><Database size={16} /> {seeding ? 'Loading…' : 'Load sample catalogue'}</button>
      </div>
      <div className="card">
        <div className="row" style={{ marginBottom: 10 }}><Share2 size={20} /><h2>Instagram publishing log</h2></div>
        {d.logs.length === 0 ? <p className="muted">No posts yet. The n8n workflow writes a log entry every time it runs.</p> : (
          <div className="table-wrap" style={{ boxShadow: 'none' }}><table>
            <thead><tr><th>When</th><th>Product</th><th>Status</th><th>Details</th></tr></thead>
            <tbody>{d.logs.map((l) => <tr key={l.id}><td className="muted">{fmtDateTime(l.timestamp)}</td><td>{l.productName || l.productId}</td><td><Pill status={l.status === 'published' ? 'published' : l.status === 'error' ? 'error' : 'pending'} />{' '}<span className="small muted">{l.status}</span></td><td className="small">{l.error || l.instagramPostId || ''}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
      {toast}
    </>
  );
}
