'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { LIMITS, PLATFORMS, postText, when, type Platform } from '@/lib/data';

export default function Review() {
  const { posts, approvedCount, editPost, savePost, approvePost, retryPost } = useStore();
  const [sel, setSel] = useState(0);
  const [plat, setPlat] = useState<Platform>('Instagram');
  const [toast, setToast] = useState('');
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('post'));
    const i = posts.findIndex((x) => x.id === id);
    if (i >= 0) setSel(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);
  const total = posts.length;
  const left = total - approvedCount;
  if (!total) return (
    <div className="container stack g16">
      <h1 className="serif" style={{ fontSize: 'clamp(28px,4vw,36px)', lineHeight: 1.1 }}>Nothing to review yet</h1>
      <p className="soft" style={{ margin: 0 }}>Log your work, then generate this week&apos;s drafts from the home page.</p>
      <Link href="/app" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Go to this week</Link>
    </div>
  );
  const p = posts[Math.min(sel, total - 1)];
  const text = postText(p);
  const limit = LIMITS[plat];
  const over = text.length > limit;
  const shown = plat === 'X' ? text.slice(0, 280) : text;
  const next = () => setSel((i) => Math.min(i + 1, total - 1));
  const approve = async () => {
    if (!p.approved) { try { await approvePost(p.id); } catch { return; } setToast(`Approved · ${approvedCount + 1} of ${total}`); }
    next();
  };
  const blur = () => { savePost(p.id).catch(() => {}); }; // failure shows in the store's toast; the edit stays
  return (
    <div className="container stack g16" style={{ maxWidth: 1360, gap: 20 }}>
      <div className="row wrap g16" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="stack g8">
          <h1 className="serif" style={{ fontSize: 'clamp(28px,4vw,36px)', lineHeight: 1.1 }}>Review your week</h1>
          <span className="soft" style={{ fontSize: 15 }}>{approvedCount} approved · {left} to go. Tap a post, make it yours, approve.</span>
        </div>
        <div style={{ width: 280, maxWidth: '100%' }}>
          <div className="bar"><span style={{ width: `${(approvedCount / total) * 100}%` }} /></div>
          <span className="muted" style={{ fontSize: 12 }}>{Math.round((approvedCount / total) * 100)}% complete</span>
        </div>
      </div>
      {left === 0 && (
        <div className="card row wrap g16" style={{ background: 'var(--ok-bg)', borderColor: '#1F4D35', justifyContent: 'space-between' }}>
          <strong style={{ color: 'var(--ok)' }}>All {total} posts approved. Your week is scheduled.</strong>
          <Link href="/app/calendar" className="btn btn-sm btn-primary">See calendar</Link>
        </div>
      )}
      <div className="review">
        <nav aria-label="Posts" className="plist">
          {posts.map((x, i) => (
            <button key={x.id} className={`pitem ${i === sel ? 'sel' : ''}`} onClick={() => setSel(i)} aria-current={i === sel}>
              <i style={{ background: x.status === 'failed' ? '#E0564F' : x.approved ? '#1F9D6B' : '#E0A21B' }} />
              <span className="stack" style={{ gap: 3, minWidth: 0 }}>
                <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{when(x)} · {label(x.status)}</span>
                <span style={{ fontSize: 14, lineHeight: 1.35 }}>{x.hook}</span>
              </span>
            </button>
          ))}
        </nav>
        <section className="card card-lg stack" style={{ gap: 18, minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{when(p)} · {p.project}</span>
            <span className={`pill ${p.status === 'failed' ? '' : p.approved ? 'pill-ok' : 'pill-warn'}`} style={p.status === 'failed' ? { color: 'var(--danger)' } : undefined}>{label(p.status)}</span>
          </div>
          {p.problem && (
            <div className="row wrap g12" role="status" style={{ padding: 12, borderRadius: 12, background: '#3A1414', border: '1px solid #6B2A2A', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 14, color: 'var(--danger)', overflowWrap: 'anywhere', flex: '1 1 240px' }}>{p.problem}</span>
              {p.status === 'failed' && <button className="btn btn-sm" onClick={() => retryPost(p.id).catch(() => {})}>Retry</button>}
            </div>
          )}
          <div><label className="lbl" htmlFor="hook">Hook <span className="muted" style={{ fontWeight: 400 }}>· the first line people see</span></label>
            <input id="hook" className="input" style={{ fontSize: 18, fontWeight: 600 }} value={p.hook} onChange={(e) => editPost(p.id, { hook: e.target.value })} onBlur={blur} disabled={p.status === 'posted'} /></div>
          <div><label className="lbl" htmlFor="body">Story</label>
            <textarea id="body" className="input" rows={5} style={{ fontSize: 15 }} value={p.body} onChange={(e) => editPost(p.id, { body: e.target.value })} onBlur={blur} disabled={p.status === 'posted'} /></div>
          <div><label className="lbl" htmlFor="tags">Hashtags</label>
            <input id="tags" className="input" style={{ fontSize: 14, color: 'var(--accent-text)' }} value={p.tags} onChange={(e) => editPost(p.id, { tags: e.target.value })} onBlur={blur} disabled={p.status === 'posted'} /></div>
          <div className="row wrap g8"><span className="muted" style={{ fontSize: 13 }}>Rewrite it:</span>
            {['Shorter', 'Warmer', 'More direct', 'Add a story'].map((t) => <button key={t} className="chip" style={{ minHeight: 36, fontSize: 13 }} disabled title="Needs the backend">{t}</button>)}
          </div>
          <div className="row wrap g12"><span className="lbl" style={{ flex: '0 0 100%', margin: 0 }}>Image</span>
            <span style={{ width: 84, height: 84, borderRadius: 14, background: p.thumb, outline: '3px solid var(--accent)', outlineOffset: 2 }} />
            <span className="row soft" style={{ width: 84, height: 84, borderRadius: 14, border: '1.5px dashed #4A4666', justifyContent: 'center', textAlign: 'center', fontSize: 12, padding: 6 }}>Upload your own</span>
            <span className="row soft" style={{ width: 84, height: 84, borderRadius: 14, border: '1.5px dashed #4A4666', justifyContent: 'center', textAlign: 'center', fontSize: 12, padding: 6 }}>Generate with AI</span>
          </div>
          <div className="row wrap g12" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 18, marginTop: 'auto' }}>
            <button className="btn" onClick={next}>Skip for now</button>
            <button className="btn btn-primary btn-lg" onClick={approve} style={{ minHeight: 48 }}>{p.approved ? 'Next post' : 'Approve and next'}</button>
          </div>
        </section>
        <aside className="stack g12" style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 16 }}>Live preview</h2>
          <div className="seg" role="tablist">
            {PLATFORMS.map((x) => <button key={x} role="tab" aria-selected={plat === x} className={plat === x ? 'on' : ''} onClick={() => setPlat(x)}>{x}</button>)}
          </div>
          <div className="card stack g12" style={{ padding: 18, borderRadius: 20 }}>
            <div className="row g12"><span style={{ width: 38, height: 38, borderRadius: '50%', background: 'linear-gradient(135deg,#6C4DFF,#B58CFF)' }} />
              <div className="stack"><strong style={{ fontSize: 14 }}>you</strong><span className="muted" style={{ fontSize: 12 }}>{plat === 'LinkedIn' ? 'Freelance developer' : '@you'}</span></div></div>
            {plat !== 'X' && <div className="thumb" style={{ background: p.thumb, height: 200, boxSizing: 'border-box' }}>{p.project}</div>}
            <div className="ptext">{shown}</div>
            <div className="row" style={{ justifyContent: 'space-between', fontSize: 12, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
              <span className="muted">{over ? 'Too long: it will be trimmed' : plat === 'X' ? 'Text only for now' : 'Looks good'}</span>
              <strong style={{ color: over ? 'var(--danger)' : 'var(--muted)' }}>{text.length} / {limit}</strong>
            </div>
          </div>
        </aside>
      </div>
      {toast && <div className="toast" role="status">✓ {toast}</div>}
    </div>
  );
}

const label = (status: string) => ({ draft: 'Needs review', queued: 'Approved', posted: 'Posted', failed: 'Failed' })[status] ?? status;
