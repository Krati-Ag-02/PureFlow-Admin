import { useEffect, useMemo, useState } from 'react';
import { Heart, MessageCircle, Send, Bookmark, Info, ShoppingBag } from 'lucide-react';
import { useData } from '../data';
import { previewPost } from '../lib/instagram';
import { fmtDateTime, inr, productImage } from '../lib/format';
import { PageHead, Pill, Spinner } from '../ui';

function Avatar() { return <span className="ig-avatar">P</span>; }

function PostMock({ image, caption }) {
  return (
    <div className="phone" aria-label="Instagram post preview">
      <div className="ig-head"><Avatar /><b>pureflow</b></div>
      <img className="ig-img" src={image} alt="" />
      <div className="ig-actions"><Heart size={22} /><MessageCircle size={22} /><Send size={22} /><span style={{ flex: 1 }} /><Bookmark size={22} /></div>
      <div className="ig-cap"><b>pureflow</b> {caption}</div>
    </div>
  );
}

function StoryMock({ product, image }) {
  return (
    <div className="phone story" aria-label="Instagram story preview">
      <div className="story-bar"><span /></div>
      <div className="ig-head" style={{ color: '#fff', position: 'absolute', top: 18, left: 12 }}><Avatar /><b>pureflow</b><span style={{ opacity: .7, fontWeight: 500 }}>Sponsored demo</span></div>
      <img className="story-img" src={image} alt="" />
      <div className="story-title">{product.name}</div>
      <div className="story-cta"><ShoppingBag size={16} /> Shop now · {inr(product.retailPrice)}</div>
    </div>
  );
}

export default function Instagram() {
  const d = useData();
  const [pid, setPid] = useState('');
  const sorted = useMemo(() => [...(d.products || [])].sort((a, b) => a.id.localeCompare(b.id)), [d.products]);
  const product = sorted.find((p) => p.id === pid) || sorted[0];
  const [caption, setCaption] = useState('');
  useEffect(() => { if (product) setCaption(previewPost(product).full); }, [product?.id]);
  if (!d.ready) return <Spinner />;

  return (
    <>
      <PageHead title="Instagram" sub="Post and story preview, plus the automation log" />
      <div className="banner warn"><Info size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Preview only. Nothing is posted to Instagram from this page. The n8n workflow creates the real AI image and caption every day and records it in the log below.</div>
      {!product ? <div className="card muted">Load the sample catalogue in Settings to preview posts.</div> : (
        <div className="ig-layout">
          <div className="card">
            <div className="field"><label>Product</label>
              <select className="input" value={product.id} onChange={(e) => setPid(e.target.value)} aria-label="Product to preview">
                {sorted.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></div>
            <div className="field"><label>Caption and hashtags (template preview)</label>
              <textarea className="input" rows={8} value={caption} onChange={(e) => setCaption(e.target.value)} aria-label="Caption" /></div>
            <p className="muted small" style={{ margin: 0 }}>{caption.length} / 2200 characters. In the real workflow Gemini writes this text and the AI image replaces the product picture.</p>
          </div>
          <div className="ig-phones">
            <PostMock image={productImage(product)} caption={caption} />
            <StoryMock product={product} image={productImage(product)} />
          </div>
        </div>
      )}
      <h2 style={{ margin: '28px 0 12px' }}>Automation log</h2>
      {d.logs.length === 0 ? <div className="card muted">No runs yet. Each time the n8n workflow runs, one entry appears here with its image, caption and status.</div> : (
        <div className="log-grid">
          {d.logs.map((l) => (
            <div className="card" key={l.id}>
              <div className="row between"><b>{l.productName || 'Run'}</b><Pill status={l.status === 'published' ? 'published' : l.status === 'error' ? 'error' : 'pending'} /></div>
              <div className="muted small" style={{ margin: '4px 0 10px' }}>{fmtDateTime(l.timestamp)} · {l.status}</div>
              {l.imageUrl && <img src={l.imageUrl} alt="" className="log-img" />}
              {l.caption && <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{l.caption}</p>}
              {l.error && <p className="small" style={{ color: 'var(--bad)' }}>{l.error}</p>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
