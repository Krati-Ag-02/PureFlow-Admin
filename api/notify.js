// Vercel serverless function: POST /api/notify
// Sends push (Expo/FCM), email (EmailJS) and SMS (TextBee) for an order or service event.
// Secrets live in Vercel environment variables, never in the apps.
//
// Body: { idToken, event: 'order_placed' | 'order_status' | 'service_status', id }
//  - idToken is the caller's Firebase ID token. We verify it, then read the document AS THAT USER
//    through the Firestore REST API, so your security rules decide what the caller may touch.
//  - order_placed: only the order's owner, and only within 10 minutes of creating it.
//  - order_status / service_status: only admins (a document exists in /admins/{uid}).

const env = (k) => process.env[k] || '';
const FS = () => `https://firestore.googleapis.com/v1/projects/${env('FIREBASE_PROJECT_ID')}/databases/(default)/documents`;

function fromFs(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromFs(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFs);
  return null;
}

async function getDoc(path, token) {
  const r = await fetch(`${FS()}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const j = await r.json();
  return Object.fromEntries(Object.entries(j.fields || {}).map(([k, v]) => [k, fromFs(v)]));
}

async function verify(idToken) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env('FIREBASE_API_KEY')}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  return j.users?.[0]?.localId || null;
}

const phone91 = (p) => { const d = String(p || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? '+91' + d : null; };

async function sendPush(token, title, body) {
  if (!token) return 'skipped';
  try {
    const r = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ to: token, title, body, sound: 'default' }),
    });
    return r.ok ? 'sent' : 'failed';
  } catch { return 'failed'; }
}

async function sendEmail(to, name, subject, message) {
  if (!to || !env('EMAILJS_SERVICE_ID') || !env('EMAILJS_TEMPLATE_ID') || !env('EMAILJS_PUBLIC_KEY')) return 'skipped';
  try {
    const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: env('EMAILJS_SERVICE_ID'), template_id: env('EMAILJS_TEMPLATE_ID'), user_id: env('EMAILJS_PUBLIC_KEY'),
        ...(env('EMAILJS_PRIVATE_KEY') ? { accessToken: env('EMAILJS_PRIVATE_KEY') } : {}),
        template_params: { to_email: to, to_name: name || 'there', subject, message },
      }),
    });
    return r.ok ? 'sent' : 'failed';
  } catch { return 'failed'; }
}

async function sendSms(phone, message) {
  const to = phone91(phone);
  if (!to || !env('TEXTBEE_API_KEY') || !env('TEXTBEE_DEVICE_ID')) return 'skipped';
  try {
    const r = await fetch(`https://api.textbee.dev/api/v1/gateway/devices/${env('TEXTBEE_DEVICE_ID')}/send-sms`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': env('TEXTBEE_API_KEY') }, body: JSON.stringify({ recipients: [to], message }),
    });
    return r.ok ? 'sent' : 'failed';
  } catch { return 'failed'; }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!env('FIREBASE_PROJECT_ID') || !env('FIREBASE_API_KEY')) return res.status(500).json({ error: 'Server is missing FIREBASE_PROJECT_ID / FIREBASE_API_KEY' });

  const { idToken, event, id } = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  if (!idToken || !id || !['order_placed', 'order_status', 'service_status'].includes(event)) return res.status(400).json({ error: 'Bad request' });

  const uid = await verify(idToken);
  if (!uid) return res.status(401).json({ error: 'Invalid sign-in' });

  const isOrder = event !== 'service_status';
  const doc = await getDoc(`${isOrder ? 'orders' : 'serviceRequests'}/${id}`, idToken);
  if (!doc) return res.status(404).json({ error: 'Not found or not allowed' });

  if (event === 'order_placed') {
    const age = Date.now() - new Date(doc.createdAt || 0).getTime();
    if (doc.userId !== uid || !(age >= 0 && age < 10 * 60 * 1000)) return res.status(403).json({ error: 'Not allowed' });
  } else if (!(await getDoc(`admins/${uid}`, idToken))) {
    return res.status(403).json({ error: 'Admins only' });
  }

  const user = await getDoc(`users/${doc.userId}`, idToken);
  const snap = doc.customerSnapshot || {};
  const name = snap.name || user?.name;
  const email = snap.email || user?.email;
  const phone = snap.phone || doc.address?.phone || user?.phone;

  let title; let body;
  if (event === 'order_placed') { title = 'Order placed'; body = `Hi ${name || 'there'}, we received your order ${doc.orderNumber} for ₹${doc.total}. We will confirm it shortly. - PureFlow`; }
  else if (event === 'order_status') { title = 'Order update'; body = `Your order ${doc.orderNumber} is now ${doc.status}. - PureFlow`; }
  else { title = 'Service update'; body = `Your ${doc.type} request is now ${doc.status}. - PureFlow`; }

  const [push, mail, sms] = await Promise.all([
    sendPush(user?.expoPushToken, title, body),
    sendEmail(email, name, `PureFlow: ${title}`, body),
    sendSms(phone, body),
  ]);
  return res.status(200).json({ push, email: mail, sms });
}
