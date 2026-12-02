import { useEffect, useState } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Package, Users, UserCheck, Wrench, Share2, Settings as Cog, LogOut, Menu, Droplet } from 'lucide-react';
import { db, isConfigured } from './lib/db';
import { DataProvider, useData } from './data';
import { computeStats } from './lib/stats';
import { Spinner } from './ui';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import Products from './pages/Products';
import Customers from './pages/Customers';
import Dealers from './pages/Dealers';
import Services from './pages/Services';
import Settings from './pages/Settings';
import Instagram from './pages/Instagram';

function Login({ notAdmin }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Enter a valid email address.');
    if (pw.length < 6) return setErr('Password must be at least 6 characters.');
    setBusy(true); setErr('');
    try { await db.signIn(email.trim(), pw); }
    catch { setErr('Email or password is incorrect.'); setBusy(false); }
  };
  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <div className="brand" style={{ color: 'var(--navy)', padding: '0 0 6px' }}><i style={{ background: 'var(--teal-s)', color: 'var(--teal)' }}><Droplet size={18} /></i>PureFlow</div>
        <h2 style={{ marginBottom: 4 }}>Admin sign in</h2>
        <p className="muted" style={{ marginTop: 0 }}>Manage orders, products, dealers and service requests.</p>
        {notAdmin && <div className="banner bad">This account is not an admin. Ask the store owner to add you.</div>}
        {err && <div className="banner bad" role="alert">{err}</div>}
        <div className="field"><label htmlFor="e">Email</label><input id="e" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
        <div className="field"><label htmlFor="p">Password</label><input id="p" className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></div>
        <button className="btn primary" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {notAdmin && <button type="button" className="btn" style={{ width: '100%', marginTop: 10 }} onClick={() => db.signOut()}>Use a different account</button>}
      </form>
    </div>
  );
}

function Layout({ uid }) {
  const [open, setOpen] = useState(false);
  const d = useData();
  const pending = d.ready ? computeStats(d).pendingDealers : 0;
  const links = [['/', 'Dashboard', LayoutDashboard], ['/orders', 'Orders', ShoppingCart], ['/products', 'Products', Package], ['/customers', 'Customers', Users], ['/dealers', 'Dealers', UserCheck], ['/services', 'Service Requests', Wrench], ['/instagram', 'Instagram', Share2], ['/settings', 'Settings', Cog]];
  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand"><i><Droplet size={18} /></i>PureFlow</div>
        <nav className="nav" onClick={() => setOpen(false)}>
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon size={18} />{label}{label === 'Dealers' && pending > 0 && <span className="badge-dot">{pending}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="nav" style={{ flex: 'none' }}><button onClick={() => db.signOut()}><LogOut size={18} />Logout</button></div>
      </aside>
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        <div className="topbar"><button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button><span /></div>
        <div className="content">
          {d.error && <div className="banner bad">{d.error}</div>}
          <Routes>
            <Route path="/" element={<Dashboard />} /><Route path="/orders" element={<Orders />} /><Route path="/products" element={<Products />} />
            <Route path="/customers" element={<Customers />} /><Route path="/dealers" element={<Dealers adminUid={uid} />} />
            <Route path="/services" element={<Services />} /><Route path="/instagram" element={<Instagram />} /><Route path="/settings" element={<Settings />} /><Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    if (!isConfigured()) return setState({ status: 'setup' });
    return db.onAuth(async (u) => {
      if (!u) return setState({ status: 'out' });
      setState({ status: 'checking' });
      setState((await db.isAdmin(u.uid)) ? { status: 'admin', uid: u.uid } : { status: 'notAdmin' });
    });
  }, []);

  if (state.status === 'setup') return <div className="login"><div className="card"><h2>Connect Firebase</h2><p className="muted">Open <code>src/firebaseConfig.js</code>, replace the YOUR_… values with your Firebase web app details, then restart. See SETUP.md.</p></div></div>;
  if (state.status === 'loading' || state.status === 'checking') return <div className="login"><Spinner /></div>;
  if (state.status === 'out') return <Login />;
  if (state.status === 'notAdmin') return <Login notAdmin />;
  return <HashRouter><DataProvider><Layout uid={state.uid} /></DataProvider></HashRouter>;
}
