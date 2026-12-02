// The ONLY file that talks to Firebase on the admin side.
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch,
  serverTimestamp, arrayUnion, query, orderBy, limit,
} from 'firebase/firestore';
import { firebaseConfig } from '../firebaseConfig';

export const isConfigured = () => !!firebaseConfig && !!firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('YOUR_');
import { catalogProducts, categories } from './catalog';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const fdb = getFirestore(app);

const mapDocs = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));

export const db = {
  signIn: (email, pw) => signInWithEmailAndPassword(auth, email, pw),
  signOut: () => signOut(auth),
  onAuth: (cb) => onAuthStateChanged(auth, cb),
  async isAdmin(uid) { try { return (await getDoc(doc(fdb, 'admins', uid))).exists(); } catch { return false; } },

  watch(name, cb, onErr, opts) {
    const ref = opts?.recent ? query(collection(fdb, name), orderBy('timestamp', 'desc'), limit(opts.recent)) : collection(fdb, name);
    return onSnapshot(ref, (s) => cb(mapDocs(s)), onErr);
  },
  watchDoc(path, cb) { return onSnapshot(doc(fdb, ...path), (s) => cb(s.exists() ? s.data() : null)); },

  async updateOrderStatus(order, status) {
    await updateDoc(doc(fdb, 'orders', order.id), { status, statusHistory: arrayUnion({ status, at: Date.now() }) });
    notify(order.userId, 'Order update', `Your order ${order.orderNumber} is now ${status}.`);
  },
  async updateServiceStatus(req, status) {
    await updateDoc(doc(fdb, 'serviceRequests', req.id), { status });
    notify(req.userId, 'Service update', `Your ${req.type} request is now ${status}.`);
  },
  async setDealerStatus(app_, status, adminUid, reason = '') {
    const b = writeBatch(fdb);
    b.update(doc(fdb, 'users', app_.id), { dealerStatus: status });
    b.update(doc(fdb, 'dealerApplications', app_.id), { status, reviewedBy: adminUid, reviewedAt: serverTimestamp(), rejectionReason: status === 'rejected' ? reason : '' });
    await b.commit();
  },
  newProductId: () => doc(collection(fdb, 'products')).id,
  async saveProduct(p, wholesalePrice) {
    const { id, ...data } = p;
    const b = writeBatch(fdb);
    b.set(doc(fdb, 'products', id), data, { merge: true });
    b.set(doc(fdb, 'wholesalePrices', id), { price: Number(wholesalePrice) });
    await b.commit();
  },
  async deleteProduct(id) {
    const b = writeBatch(fdb);
    b.delete(doc(fdb, 'products', id)); b.delete(doc(fdb, 'wholesalePrices', id));
    await b.commit();
  },
  async setProductFields(id, fields) { await updateDoc(doc(fdb, 'products', id), fields); },
  async saveSettings(s) { await setDoc(doc(fdb, 'settings', 'store'), s, { merge: true }); },

  // One-click sample catalogue (53 products + wholesale prices + categories). Safe to run again.
  async seedCatalogue(onProgress) {
    const b = writeBatch(fdb);
    categories.forEach((c, i) => b.set(doc(fdb, 'categories', c.id), { name: c.name, icon: c.icon, order: i }));
    catalogProducts.forEach((p) => {
      const { wholesalePrice, hasOwnImage, ...pub } = p;
      b.set(doc(fdb, 'products', p.id), { ...pub, instagramPostedAt: null }, { merge: true });
      b.set(doc(fdb, 'wholesalePrices', p.id), { price: wholesalePrice });
    });
    b.set(doc(fdb, 'settings', 'store'), { storeName: 'PureFlow', shippingFee: 99, freeShippingThreshold: 999, contact: 'support@pureflow.example' }, { merge: true });
    await b.commit();
    onProgress && onProgress(catalogProducts.length);
    return catalogProducts.length;
  },
};

// Push via the free Expo Push API. Best effort: needs a phone build that registered a token,
// and some browsers may block the request. Failures never block the status update.
async function notify(userId, title, body) {
  try {
    const u = await getDoc(doc(fdb, 'users', userId));
    const to = u.exists() && u.data().expoPushToken;
    if (!to) return;
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ to, title, body }),
    });
  } catch { /* ignore */ }
}
