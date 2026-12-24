'use client';
import { slotLabel, useStore } from '@/lib/store';
import { PLATFORMS } from '@/lib/data';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']; // 0=Mon, as the backend
const HOURS = Array.from({ length: 24 }, (_, h) => h);

const mark: Record<string, [string, string]> = {
  Instagram: ['IG', 'linear-gradient(135deg,#7A2E5C,#E0568F)'], X: ['X', '#2A2838'], Threads: ['Th', '#3A3750'], LinkedIn: ['in', '#1F5FA8'],
};
const note: Record<string, string> = { Instagram: 'Business or Creator account', X: 'Posts as you', Threads: 'Tester access accepted', LinkedIn: 'Your personal profile' };

export default function Settings() {
  const { accounts, autopilot, settings, patchSettings } = useStore();
  const set = (patch: Parameters<typeof patchSettings>[0]) => { patchSettings(patch).catch(() => {}); }; // errors show in the toast
  const counts = [...new Set([3, 6, 9, 12, 18, settings.postsPerWeek])].sort((a, b) => a - b);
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
                <button className="btn btn-sm" disabled title="Connecting accounts comes with publishing">{accounts[p] ? 'Disconnect' : 'Connect soon'}</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="card card-lg stack" style={{ gap: 22, maxWidth: 760 }}>
        <div className="row g16" style={{ justifyContent: 'space-between' }}>
          <div className="stack g8"><h2 style={{ fontSize: 20 }}>Weekly autopilot</h2><span className="muted" style={{ fontSize: 14 }}>We draft your week, you approve, we post.</span></div>
          <button className="switch" role="switch" aria-checked={autopilot} aria-label="Weekly autopilot" onClick={() => set({ automationOn: !autopilot })} />
        </div>
        <p style={{ margin: 0, fontSize: 17, lineHeight: 2.2 }}>
          Draft my week every <Sel label="Day" value={settings.genDay} onChange={(v) => set({ genDay: v })} opts={WEEKDAYS.map((d, i) => [i, d])} /> at <Sel label="Time" value={settings.genHour} onChange={(v) => set({ genHour: v })} opts={HOURS.map((h) => [h, slotLabel(`${h}:00`)])} />, with about <Sel label="Posts" value={settings.postsPerWeek} onChange={(v) => set({ postsPerWeek: v })} opts={counts.map((n) => [n, `${n} posts`])} />.
        </p>
        <div className="stack g8"><strong style={{ fontSize: 14 }}>Your voice</strong>
          <div className="row wrap g8">{['Confident', 'Friendly', 'Technical', 'Playful'].map((v) => <button key={v} className={`chip ${settings.tone.startsWith(v.toLowerCase()) ? 'on' : ''}`} onClick={() => set({ tone: `${v.toLowerCase()}, practical, first person, no fluff` })}>{v}</button>)}</div></div>
        <label className="row g12" style={{ padding: 16, borderRadius: 16, background: '#0F2A1C', border: '1px solid #1F4D35', alignItems: 'flex-start' }}>
          <input type="checkbox" checked disabled style={{ width: 18, height: 18, marginTop: 2 }} />
          <span className="stack"><strong style={{ fontSize: 15, color: 'var(--ok)' }}>Always ask me before posting</strong>
            <span style={{ fontSize: 13, color: '#9FDDBB' }}>Nothing goes live until you approve it. Client names stay hidden unless you say otherwise.</span></span>
        </label>
      </section>
    </div>
  );
}
function Sel({ label, opts, value, onChange }: { label: string; opts: [number, string][]; value: number; onChange: (v: number) => void }) {
  return <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ fontWeight: 600, padding: '6px 12px', borderRadius: 10, border: '1px solid var(--line2)', background: '#0F0E17', color: 'var(--accent-text)' }}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
}
