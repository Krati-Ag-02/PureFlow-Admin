import { render, screen, within, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, test, expect, beforeEach } from 'vitest';

const h = vi.hoisted(() => {
  const state = { user: null, admin: false, data: {}, watchers: {}, calls: [], authCb: null };
  const emit = (name) => (state.watchers[name] || []).forEach((cb) => cb(state.data[name] || []));
  return { state, emit };
});

vi.mock('../lib/db', () => ({
  isConfigured: () => true,
  db: {
    signIn: async (e, p) => { if (p !== 'secret1') throw new Error('bad'); h.state.user = { uid: e.startsWith('admin') ? 'adm' : 'cus' }; h.state.authCb(h.state.user); },
    signOut: async () => { h.state.user = null; h.state.authCb(null); },
    onAuth: (cb) => { h.state.authCb = cb; cb(h.state.user); return () => {}; },
    isAdmin: async (uid) => uid === 'adm',
    watch: (name, cb) => { (h.state.watchers[name] ||= []).push(cb); cb(h.state.data[name] || []); return () => {}; },
    watchDoc: (path, cb) => { cb(null); return () => {}; },
    updateOrderStatus: async (o, s) => { h.state.calls.push(['order', o.id, s]); },
    updateServiceStatus: async (r, s) => { h.state.calls.push(['service', r.id, s]); },
    setDealerStatus: async (a, s, uid) => { h.state.calls.push(['dealer', a.id, s, uid]); },
    saveProduct: async (p, w) => { h.state.calls.push(['product', p.name, w]); },
    deleteProduct: async () => {}, setProductFields: async () => {}, saveSettings: async () => {}, seedCatalogue: async () => 53,
    newProductId: () => 'newid',
  },
}));

import App from '../App';
import { validateProduct } from '../pages/Products';
import { computeStats } from '../lib/stats';

const order = (id, status, total, extra = {}) => ({ id, orderNumber: 'PF-' + id, userId: 'cus', userRole: 'customer', status, total, subtotal: total, shipping: 0,
  customerSnapshot: { name: 'Aarav', email: 'a@x.com', phone: '9876543210' }, items: [{ productId: 'pf1', name: 'Aqua Pro', unitPrice: total, qty: 1 }], address: { name: 'Aarav', line: '12 MG Road', city: 'Lucknow', pin: '226001' }, paymentMethod: 'cod', paymentStatus: 'pending', ...extra });

beforeEach(() => {
  Object.assign(h.state, { user: null, calls: [], watchers: {}, data: {
    orders: [order('1', 'placed', 1000), order('2', 'delivered', 2000), order('3', 'shipped', 500)],
    users: [{ id: 'cus', role: 'customer', name: 'Aarav' }, { id: 'c2', role: 'customer', name: 'Bela' }, { id: 'd1', role: 'dealer', name: 'Dev' }],
    dealerApplications: [{ id: 'd1', status: 'pending', businessName: 'Dev Water Co', name: 'Dev', email: 'd@x.com', phone: '1' }, { id: 'd2', status: 'approved', businessName: 'Old Dealer' }],
    serviceRequests: [{ id: 's1', type: 'Repair', status: 'requested', productName: 'Aqua', userId: 'cus', customerSnapshot: { name: 'Aarav' }, preferredDate: '05/12/2026', address: 'x' }],
    products: [], wholesalePrices: [], instagramLogs: [],
  } });
  window.location.hash = '#/';
});

const signInAs = async (email) => {
  const u = userEvent.setup();
  render(<App />);
  await u.type(await screen.findByLabelText('Email'), email);
  await u.type(screen.getByLabelText('Password'), 'secret1');
  await u.click(screen.getByRole('button', { name: 'Sign in' }));
  return u;
};

describe('pure logic', () => {
  test('computeStats counts from data, nothing hardcoded', () => {
    const s = computeStats(h.state.data.orders ? { orders: [order('1', 'placed', 100), order('2', 'delivered', 50), order('3', 'cancelled', 10)], users: [{ role: 'customer' }, { role: 'dealer' }], applications: [{ status: 'pending' }, { status: 'approved' }], services: [{}, {}] } : {});
    expect(s).toMatchObject({ totalOrders: 3, pendingOrders: 1, completedOrders: 1, totalCustomers: 1, pendingDealers: 1, totalServices: 2, revenue: 50 });
  });
  test('product validation catches bad input', () => {
    const ok = { name: 'Aqua Pro', retailPrice: '1000', wholesalePrice: '800', stock: '5', minBulkQty: '2', imageUrl: '' };
    expect(validateProduct(ok)).toEqual({});
    expect(validateProduct({ ...ok, name: 'x' }).name).toBeTruthy();
    expect(validateProduct({ ...ok, wholesalePrice: '1200' }).wholesalePrice).toMatch(/lower/);
    expect(validateProduct({ ...ok, stock: '-1' }).stock).toBeTruthy();
    expect(validateProduct({ ...ok, imageUrl: 'http://x.com/a.png' }).imageUrl).toBeTruthy();
  });
});

describe('access control', () => {
  test('non-admin account is blocked from the dashboard', async () => {
    await signInAs('customer@x.com');
    expect(await screen.findByText(/not an admin/i)).toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).toBeNull();
  });
  test('wrong password shows an error', async () => {
    const u = userEvent.setup(); render(<App />);
    await u.type(await screen.findByLabelText('Email'), 'admin@x.com'); await u.type(screen.getByLabelText('Password'), 'wrongpw');
    await u.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('incorrect');
  });
});

describe('admin features', () => {
  test('dashboard shows live counts and a new order appears without reload', async () => {
    await signInAs('admin@x.com');
    expect(await screen.findByTestId('stat-Total orders')).toHaveTextContent('3');
    expect(screen.getByTestId('stat-Pending orders')).toHaveTextContent('2');
    expect(screen.getByTestId('stat-Completed orders')).toHaveTextContent('1');
    expect(screen.getByTestId('stat-Total customers')).toHaveTextContent('2');
    expect(screen.getByTestId('stat-Pending dealer applications')).toHaveTextContent('1');
    expect(screen.getByTestId('stat-Service requests')).toHaveTextContent('1');
    await act(async () => { h.state.data.orders = [...h.state.data.orders, order('4', 'placed', 700)]; h.emit('orders'); });
    expect(screen.getByTestId('stat-Total orders')).toHaveTextContent('4');
    expect(screen.getByTestId('stat-Pending orders')).toHaveTextContent('3');
  });

  test('admin opens an order, sees details, and updates its status', async () => {
    const u = await signInAs('admin@x.com');
    await u.click(await screen.findByRole('link', { name: /Orders/ }));
    await u.click(await screen.findByText('PF-1'));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByText('a@x.com')).toBeInTheDocument();
    expect(within(dlg).getByText('Aqua Pro')).toBeInTheDocument();
    await u.click(within(dlg).getByRole('button', { name: 'shipped' }));
    expect(h.state.calls).toContainEqual(['order', '1', 'shipped']);
  });

  test('admin approves a dealer application', async () => {
    const u = await signInAs('admin@x.com');
    await u.click(await screen.findByRole('link', { name: /Dealers/ }));
    expect(await screen.findByText('Dev Water Co')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Approve' }));
    expect(h.state.calls).toContainEqual(['dealer', 'd1', 'approved', 'adm']);
  });

  test('admin updates a service request status', async () => {
    const u = await signInAs('admin@x.com');
    await u.click(await screen.findByRole('link', { name: /Service Requests/ }));
    await u.click(await screen.findByText('Repair'));
    await u.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'scheduled' }));
    expect(h.state.calls).toContainEqual(['service', 's1', 'scheduled']);
  });

  test('order detail labels a demo online payment clearly', async () => {
    h.state.data.orders = [order('9', 'placed', 598, { paymentMethod: 'online_demo', paymentStatus: 'paid_demo', paymentReference: 'DEMO-ABC123' })];
    const u = await signInAs('admin@x.com');
    await u.click(await screen.findByRole('link', { name: /Orders/ }));
    await u.click(await screen.findByText('PF-9'));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByText(/Online payment \(demo\)/)).toHaveTextContent('paid, demo');
    expect(within(dlg).getByText(/DEMO-ABC123/)).toBeInTheDocument();
  });

  test('instagram page shows post and story previews and the automation log', async () => {
    h.state.data.products = [{ id: 'pf001', name: 'PureFlow Aqua Pro', category: 'ro', tech: 'RO + UV', retailPrice: 14999, imageKey: 'pf001', isActive: true }];
    h.state.data.instagramLogs = [{ id: 'l1', status: 'skipped_not_configured', productName: 'PureFlow Aqua Pro', caption: 'Pure water.', imageUrl: 'https://x/y.jpg', timestamp: '2026-12-02T10:00:00Z' }];
    const u = await signInAs('admin@x.com');
    await u.click(await screen.findByRole('link', { name: /Instagram/ }));
    expect(await screen.findByLabelText('Instagram post preview')).toBeInTheDocument();
    expect(screen.getByLabelText('Instagram story preview')).toHaveTextContent('Shop now');
    expect(screen.getByLabelText('Caption').value).toMatch(/#ROWaterPurifier/);
    expect(screen.getByText(/Preview only/)).toBeInTheDocument();
    expect(screen.getByText('Pure water.')).toBeInTheDocument();
  });

  test('adding a product validates, then saves with wholesale price', async () => {
    const u = await signInAs('admin@x.com');
    await u.click(await screen.findByRole('link', { name: /Products/ }));
    await u.click(await screen.findByRole('button', { name: /Add product/ }));
    await u.click(screen.getByRole('button', { name: 'Save product' }));
    expect(await screen.findByText(/Enter a product name/)).toBeInTheDocument();
    expect(h.state.calls.length).toBe(0);
    const dlg = screen.getByRole('dialog');
    const nums = within(dlg).getAllByRole('spinbutton'); // retail, wholesale, stock, minBulk
    await u.type(within(dlg).getAllByRole('textbox')[0], 'PureFlow Test Unit');
    await u.type(nums[0], '1000'); await u.type(nums[1], '800'); await u.type(nums[2], '12');
    await u.click(screen.getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(h.state.calls).toContainEqual(['product', 'PureFlow Test Unit', '800']));
  });
});
