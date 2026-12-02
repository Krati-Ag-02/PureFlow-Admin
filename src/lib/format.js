export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const toDate = (t) => (t?.toDate ? t.toDate() : t ? new Date(t) : null);
export const fmtDate = (t) => {
  const d = toDate(t);
  return d && !isNaN(d) ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
};
export const fmtDateTime = (t) => {
  const d = toDate(t);
  return d && !isNaN(d) ? d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
};
export const payLabel = (o) => (o.paymentMethod === 'online_demo' ? 'Online payment (demo)' : 'Cash on delivery');
export const productImage = (p) => p.imageUrl || (p.imageKey ? `/products/${p.imageKey}.png` : '');
