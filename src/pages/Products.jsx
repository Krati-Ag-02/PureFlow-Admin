import { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Package } from 'lucide-react';
import { db } from '../lib/db';
import { useData } from '../data';
import { categories } from '../lib/catalog';
import { inr, productImage } from '../lib/format';
import { Empty, Field, Modal, PageHead, Pill, Spinner, useToast } from '../ui';

const blank = { name: '', category: 'ro', brand: 'PureFlow', retailPrice: '', wholesalePrice: '', minBulkQty: 5, stock: '', capacity: '', tech: '', description: '', imageUrl: '', isActive: true };

export function validateProduct(f) {
  const e = {};
  if (f.name.trim().length < 3) e.name = 'Enter a product name (3+ characters).';
  if (!(Number(f.retailPrice) > 0)) e.retailPrice = 'Enter a retail price above 0.';
  if (!(Number(f.wholesalePrice) > 0)) e.wholesalePrice = 'Enter a wholesale price above 0.';
  else if (Number(f.wholesalePrice) >= Number(f.retailPrice)) e.wholesalePrice = 'Wholesale must be lower than retail.';
  if (!(Number.isInteger(Number(f.stock)) && Number(f.stock) >= 0 && f.stock !== '')) e.stock = 'Enter stock as a whole number (0 or more).';
  if (!(Number(f.minBulkQty) >= 1)) e.minBulkQty = 'Minimum bulk quantity must be at least 1.';
  if (f.imageUrl && !/^https:\/\//.test(f.imageUrl)) e.imageUrl = 'Use a public https:// image link, or leave empty.';
  return e;
}

export default function Products() {
  const d = useData();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [form, setForm] = useState(null);
  const [errs, setErrs] = useState({});
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState(null);
  const [toast, show] = useToast();

  const list = useMemo(() => (d.products || []).filter((p) => (cat === 'all' || p.category === cat) && p.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.id.localeCompare(b.id)), [d.products, q, cat]);
  if (!d.ready) return <Spinner />;

  const edit = (p) => { setErrs({}); setForm(p ? { ...blank, ...p, wholesalePrice: d.wholesaleMap[p.id] ?? '' } : { ...blank, id: db.newProductId() }); };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async () => {
    const e = validateProduct(form);
    setErrs(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const { wholesalePrice, ...p } = form;
      await db.saveProduct({ ...p, name: p.name.trim(), retailPrice: Number(p.retailPrice), stock: Number(p.stock), minBulkQty: Number(p.minBulkQty), rating: p.rating || 4.0, imageUrl: p.imageUrl.trim() }, wholesalePrice);
      show('Product saved'); setForm(null);
    } catch { show('Could not save. Check your connection and admin access.'); }
    setSaving(false);
  };
  const remove = async () => {
    try { await db.deleteProduct(del.id); show('Product deleted'); } catch { show('Could not delete the product.'); }
    setDel(null);
  };
  const quick = async (p, fields) => { try { await db.setProductFields(p.id, fields); } catch { show('Update failed.'); } };

  return (
    <>
      <PageHead title="Products" sub={`${d.products.length} products`}>
        <button className="btn primary" onClick={() => edit(null)}><Plus size={16} /> Add product</button>
      </PageHead>
      <div className="row wrap" style={{ marginBottom: 14 }}>
        <div className="search"><Search size={16} /><input className="input" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input" style={{ width: 170 }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {d.products.length === 0 ? <div className="card"><Empty icon={Package} title="No products yet" text="Open Settings and click “Load sample catalogue”, or add a product." /></div> : (
        <div className="table-wrap"><table>
          <thead><tr><th></th><th>Product</th><th>Category</th><th>Retail</th><th>Wholesale</th><th>Stock</th><th>Active</th><th></th></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}>
              <td><img className="thumb" src={productImage(p)} alt="" /></td>
              <td><b>{p.name}</b><div className="muted small">{p.capacity} {p.tech && `· ${p.tech}`}</div></td>
              <td style={{ textTransform: 'capitalize' }}>{p.category}</td>
              <td>{inr(p.retailPrice)}</td><td>{d.wholesaleMap[p.id] ? inr(d.wholesaleMap[p.id]) : '-'}</td>
              <td><span className={`pill ${p.stock > 10 ? 'ok' : p.stock > 0 ? 'pending' : 'error'}`}>{p.stock}</span></td>
              <td><input type="checkbox" checked={!!p.isActive} onChange={(e) => quick(p, { isActive: e.target.checked })} aria-label={`Active ${p.name}`} /></td>
              <td className="right" style={{ whiteSpace: 'nowrap' }}>
                <button className="icon-btn" onClick={() => edit(p)} aria-label={`Edit ${p.name}`}><Pencil size={16} /></button>{' '}
                <button className="icon-btn" onClick={() => setDel(p)} aria-label={`Delete ${p.name}`}><Trash2 size={16} color="var(--bad)" /></button>
              </td>
            </tr>))}
          </tbody></table></div>
      )}
      {form && (
        <Modal title={d.products.some((p) => p.id === form.id) ? 'Edit product' : 'Add product'} onClose={() => setForm(null)}>
          <Field label="Name" error={errs.name}><input className={`input ${errs.name ? 'err' : ''}`} value={form.name} onChange={set('name')} /></Field>
          <div className="grid2">
            <Field label="Category"><select className="input" value={form.category} onChange={set('category')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Brand"><input className="input" value={form.brand} onChange={set('brand')} /></Field>
            <Field label="Retail price (₹)" error={errs.retailPrice}><input className={`input ${errs.retailPrice ? 'err' : ''}`} type="number" value={form.retailPrice} onChange={set('retailPrice')} /></Field>
            <Field label="Wholesale price (₹)" error={errs.wholesalePrice}><input className={`input ${errs.wholesalePrice ? 'err' : ''}`} type="number" value={form.wholesalePrice} onChange={set('wholesalePrice')} /></Field>
            <Field label="Stock" error={errs.stock}><input className={`input ${errs.stock ? 'err' : ''}`} type="number" value={form.stock} onChange={set('stock')} /></Field>
            <Field label="Minimum bulk quantity (dealers)" error={errs.minBulkQty}><input className="input" type="number" value={form.minBulkQty} onChange={set('minBulkQty')} /></Field>
            <Field label="Capacity"><input className="input" placeholder="e.g. 8 L" value={form.capacity} onChange={set('capacity')} /></Field>
            <Field label="Technology"><input className="input" placeholder="e.g. RO + UV" value={form.tech} onChange={set('tech')} /></Field>
          </div>
          <Field label="Description"><textarea className="input" rows={3} value={form.description} onChange={set('description')} /></Field>
          <Field label="Image link (optional, public https link)" error={errs.imageUrl}><input className={`input ${errs.imageUrl ? 'err' : ''}`} placeholder="https://…" value={form.imageUrl} onChange={set('imageUrl')} /></Field>
          <label className="row" style={{ marginBottom: 16 }}><input type="checkbox" checked={!!form.isActive} onChange={set('isActive')} /> Visible in the shop</label>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save product'}</button>
          </div>
        </Modal>
      )}
      {del && (
        <Modal title="Delete product?" onClose={() => setDel(null)}>
          <p>“{del.name}” will be removed from the shop. Past orders keep their own copy of the details.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => setDel(null)}>Cancel</button><button className="btn danger" onClick={remove}>Delete</button></div>
        </Modal>
      )}
      {toast}
    </>
  );
}
