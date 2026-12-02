import { useEffect, useState, useCallback } from 'react';
import { X, Inbox } from 'lucide-react';

export const Pill = ({ status }) => <span className={`pill ${status}`}>{status}</span>;
export const Spinner = () => <div className="spin" role="status" aria-label="Loading" />;

export function Empty({ icon: Icon = Inbox, title, text }) {
  return <div className="empty"><Icon size={34} /><h3 style={{ color: 'var(--navy)' }}>{title}</h3><div>{text}</div></div>;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={title} style={wide ? { maxWidth: 760 } : null}>
        <div className="row between" style={{ marginBottom: 14 }}>
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, error, children }) {
  return <div className="field"><label>{label}</label>{children}{error && <span className="err-text">{error}</span>}</div>;
}

export function useToast() {
  const [msg, setMsg] = useState('');
  const show = useCallback((m) => { setMsg(m); setTimeout(() => setMsg(''), 2600); }, []);
  return [msg ? <div className="toast" role="status">{msg}</div> : null, show];
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="row between wrap" style={{ marginBottom: 18, gap: 12 }}>
      <div><h1>{title}</h1>{sub && <div className="muted">{sub}</div>}</div>
      <div className="row wrap">{children}</div>
    </div>
  );
}
