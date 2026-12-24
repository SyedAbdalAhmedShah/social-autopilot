'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';

const nudges = ['I shipped…', 'I fixed…', 'I learned…', 'A client said…'];
export default function WorkLog() {
  const { entries, addEntry } = useStore();
  const [text, setText] = useState('');
  const [priv, setPriv] = useState(true);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try { await addEntry(text.trim(), priv); setText(''); } catch {} finally { setBusy(false); } // failure shows in the toast; text stays
  };
  return (
    <div className="container stack" style={{ gap: 28 }}>
      <header className="stack g8">
        <h1 className="serif" style={{ fontSize: 'clamp(30px,4.5vw,40px)', lineHeight: 1.1 }}>What did you work on?</h1>
        <p className="soft" style={{ margin: 0, fontSize: 16, maxWidth: 560 }}>Write it the way you&apos;d tell a friend. A few lines a day is plenty. We handle the wording.</p>
      </header>
      <div className="row wrap g24" style={{ alignItems: 'flex-start' }}>
        <section className="stack g24" style={{ flex: '2 1 520px', minWidth: 0 }}>
          <div className="card card-lg stack g16">
            <label htmlFor="entry" className="lbl" style={{ margin: 0 }}>Today&apos;s entry</label>
            <textarea id="entry" className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="I shipped dark mode for my habit tracker, and fixed a checkout bug for a client's store…" />
            <div className="row wrap g8"><span className="muted" style={{ fontSize: 13 }}>Need a nudge?</span>
              {nudges.map((n) => <button key={n} className="chip on" style={{ minHeight: 34, fontSize: 13 }} onClick={() => setText((t) => (t ? t + ' ' : '') + n + ' ')}>{n}</button>)}
            </div>
            <div className="row wrap g12" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 16 }}>
              <label className="row g8 soft" style={{ fontSize: 14 }}><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} style={{ width: 18, height: 18 }} /> Keep client names private</label>
              <button className="btn btn-primary" onClick={save} disabled={!text.trim() || busy}>Save entry</button>
            </div>
          </div>
          <div className="stack g16">
            <h2 style={{ fontSize: 18 }}>This week so far</h2>
            {[...entries].reverse().map((e) => (
              <div key={e.id} className="row g16" style={{ alignItems: 'flex-start' }}>
                <span className="muted" style={{ flex: '0 0 48px', fontSize: 13, fontWeight: 600, paddingTop: 16 }}>{e.day}</span>
                <div className="card stack g8" style={{ flex: 1, padding: '16px 18px', borderRadius: 18 }}>
                  <span style={{ fontSize: 15 }}>{e.text}</span>
                  <span className={`pill ${e.priv ? '' : 'pill-ok'}`} style={{ alignSelf: 'flex-start' }}>{e.priv ? 'Client name hidden' : 'Public project'}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
        <aside className="stack g16" style={{ flex: '1 1 300px', maxWidth: 380, minWidth: 260 }}>
          <div className="stack g8" style={{ background: 'linear-gradient(160deg,#6F4FF5,#7B5CFF)', borderRadius: 24, padding: 24, color: '#fff' }}>
            <span className="eyebrow" style={{ color: '#E3DCFF' }}>What happens next</span>
            <span className="serif" style={{ fontSize: 26, lineHeight: 1.2 }}>Sunday at 6:00 PM, we write your week.</span>
            <span style={{ fontSize: 14, color: '#EEE9FF' }}>Each post gets a hook, a short story, hashtags and an image. Nothing is posted until you approve it.</span>
          </div>
          <div className="card stack g12">
            <h2 style={{ fontSize: 16 }}>Where we look for your work</h2>
            {[['Your notes', 'On', true], ['GitHub commits', '3 repos', true], ['Upwork contracts', 'Off', false]].map(([n, s, on]) => (
              <div key={String(n)} className="row" style={{ justifyContent: 'space-between', fontSize: 14 }}><span>{n}</span><span style={{ color: on ? 'var(--ok)' : 'var(--muted)', fontWeight: on ? 600 : 400 }}>{s}</span></div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
