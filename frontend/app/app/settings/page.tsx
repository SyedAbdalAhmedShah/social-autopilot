'use client';
import { useStore } from '@/lib/store';
import { PLATFORMS } from '@/lib/data';

const mark: Record<string, [string, string]> = {
  Instagram: ['IG', 'linear-gradient(135deg,#7A2E5C,#E0568F)'], X: ['X', '#2A2838'], Threads: ['Th', '#3A3750'], LinkedIn: ['in', '#1F5FA8'],
};
const note: Record<string, string> = { Instagram: 'Business or Creator account', X: 'Posts as you', Threads: 'Tester access accepted', LinkedIn: 'Your personal profile' };

export default function Settings() {
  const { accounts, toggleAccount, autopilot, setAutopilot, voice, setVoice, reset, prefs, setPref } = useStore();
  const n = PLATFORMS.filter((p) => accounts[p]).length;
  return (
    <div className="container stack" style={{ gap: 32 }}>
      <header className="stack g8">
        <h1 className="serif" style={{ fontSize: 'clamp(30px,4.5vw,40px)', lineHeight: 1.1 }}>Accounts and autopilot</h1>
        <p className="soft" style={{ margin: 0, fontSize: 16, maxWidth: 580 }}>Connect where you post, then let Sunday handle the rest. You can pause any time.</p>
      </header>
      <section className="stack g16">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ fontSize: 20 }}>Where you post</h2><span className="muted" style={{ fontSize: 14 }}>{n} of 4 connected</span></div>
        <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
          {PLATFORMS.map((p) => (
            <div key={p} className="card stack g16">
              <div className="row g12">
                <span style={{ width: 44, height: 44, borderRadius: 14, background: mark[p][1], display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff' }}>{mark[p][0]}</span>
                <div className="stack"><strong style={{ fontSize: 16 }}>{p}</strong><span className="muted" style={{ fontSize: 13 }}>{note[p]}</span></div>
              </div>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className={`pill ${accounts[p] ? 'pill-ok' : ''}`}>{accounts[p] ? 'Connected' : 'Not connected'}</span>
                <button className={`btn btn-sm ${accounts[p] ? '' : 'btn-primary'}`} onClick={() => toggleAccount(p)}>{accounts[p] ? 'Disconnect' : 'Connect'}</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="card card-lg stack" style={{ gap: 22, maxWidth: 760 }}>
        <div className="row g16" style={{ justifyContent: 'space-between' }}>
          <div className="stack g8"><h2 style={{ fontSize: 20 }}>Weekly autopilot</h2><span className="muted" style={{ fontSize: 14 }}>We draft your week, you approve, we post.</span></div>
          <button className="switch" role="switch" aria-checked={autopilot} aria-label="Weekly autopilot" onClick={() => setAutopilot(!autopilot)} />
        </div>
        <p style={{ margin: 0, fontSize: 17, lineHeight: 2.2 }}>
          Draft my week every <Sel label="Day" value={prefs.day} onChange={(v) => setPref('day', v)} opts={['Sunday', 'Saturday']} /> at <Sel label="Time" value={prefs.time} onChange={(v) => setPref('time', v)} opts={['6:00 PM', '9:00 AM']} />, with about <Sel label="Posts" value={prefs.count} onChange={(v) => setPref('count', v)} opts={['12 posts', '6 posts', '18 posts']} />.
        </p>
        <div className="stack g8"><strong style={{ fontSize: 14 }}>Your voice</strong>
          <div className="row wrap g8">{['Confident', 'Friendly', 'Technical', 'Playful'].map((v) => <button key={v} className={`chip ${voice === v ? 'on' : ''}`} onClick={() => setVoice(v)}>{v}</button>)}</div></div>
        <label className="row g12" style={{ padding: 16, borderRadius: 16, background: '#0F2A1C', border: '1px solid #1F4D35', alignItems: 'flex-start' }}>
          <input type="checkbox" checked disabled style={{ width: 18, height: 18, marginTop: 2 }} />
          <span className="stack"><strong style={{ fontSize: 15, color: 'var(--ok)' }}>Always ask me before posting</strong>
            <span style={{ fontSize: 13, color: '#9FDDBB' }}>Nothing goes live until you approve it. Client names stay hidden unless you say otherwise.</span></span>
        </label>
        <button className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { if (confirm('Reset the demo data?')) reset(); }}>Reset demo data</button>
      </section>
    </div>
  );
}
function Sel({ label, opts, value, onChange }: { label: string; opts: string[]; value: string; onChange: (v: string) => void }) {
  return <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} style={{ fontWeight: 600, padding: '6px 12px', borderRadius: 10, border: '1px solid var(--line2)', background: '#0F0E17', color: 'var(--accent-text)' }}>{opts.map((o) => <option key={o}>{o}</option>)}</select>;
}
