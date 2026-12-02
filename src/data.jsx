import { createContext, useContext, useEffect, useState } from 'react';
import { db } from './lib/db';

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

const NAMES = { orders: 'orders', users: 'users', applications: 'dealerApplications', services: 'serviceRequests', products: 'products', wholesale: 'wholesalePrices' };

// Every page reads from here. Firestore pushes changes, so new orders appear without refreshing.
export function DataProvider({ children }) {
  const [state, setState] = useState({});
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const off = Object.entries(NAMES).map(([key, col]) =>
      db.watch(col, (rows) => setState((s) => ({ ...s, [key]: rows })), () => setError('Could not load some data. Check your connection and Firestore rules.')));
    off.push(db.watch('instagramLogs', setLogs, () => {}, { recent: 20 }));
    off.push(db.watchDoc(['settings', 'store'], setSettings));
    return () => off.forEach((f) => f && f());
  }, []);

  const ready = Object.keys(NAMES).every((k) => state[k]);
  const wholesaleMap = Object.fromEntries((state.wholesale || []).map((w) => [w.id, w.price]));
  return <Ctx.Provider value={{ ...state, ready, error, settings, logs, wholesaleMap }}>{children}</Ctx.Provider>;
}
