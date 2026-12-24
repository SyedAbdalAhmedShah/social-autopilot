'use client';
import Link from 'next/link';
import { useState } from 'react';
import Logo from '@/components/Logo';
import { PLATFORMS, type Platform } from '@/lib/data';

const T = [
  ['Let’s set up your first week.', 'A few quick questions, then Sunday drafts your first batch of posts.'],
  ['Connect where you post.', 'One click per platform. You can add the rest whenever you like.'],
  ['Make it sound like you.', 'Pick a voice. Every post is written to match it.'],
  ['You’re ready.', 'Add your first work log entry and your week starts writing itself.'],
];
const mark: Record<Platform, [string, string]> = { Instagram: ['IG', 'linear-gradient(135deg,#7A2E5C,#E0568F)'], X: ['X', '#2A2838'], Threads: ['Th', '#3A3750'], LinkedIn: ['in', '#1F5FA8'] };
const samples = [
  ['Mon 9:00 AM', 'I shipped dark mode in one evening.', 'Set up design tokens first and the rest is easy.'],
  ['Tue 5:00 PM', 'A tiny bug cost a store real sales.', 'Small bugs, big money. Here’s how I found it.'],
  ['Thu 9:00 AM', 'Push notifications are harder than chat.', 'What finally worked after three failed attempts.'],
];

export default function Signup() {
  const [step, setStep] = useState(1);
  const [on, setOn] = useState<Partial<Record<Platform, boolean>>>({});
  const [voice, setVoice] = useState('Confident');
  const last = step === 4;
  return (
    <div className="ob">
      <aside className="ob-side">
        <Logo />
        <div className="stack g16">
          <h1 className="serif" style={{ fontSize: 'clamp(34px,5vw,48px)', lineHeight: 1.08 }}>{T[step - 1][0]}</h1>
          <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: '#D6D1F5', maxWidth: 420 }}>{T[step - 1][1]}</p>
        </div>
        <span style={{ fontSize: 14, color: '#B9B2E6' }}>Takes about 2 minutes. You can change everything later.</span>
      </aside>
      <main className="ob-main">
        <div className="stack" style={{ width: '100%', maxWidth: 480, gap: 28 }}>
          <div className="stack g8">
            <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Step {step} of 4</span>
            <div className="row g8">{[1, 2, 3, 4].map((n) => <span key={n} style={{ flex: 1, height: 6, borderRadius: 99, background: n <= step ? 'var(--accent)' : 'var(--line)' }} />)}</div>
          </div>
          {step === 1 && (
            <form className="stack g16" onSubmit={(e) => { e.preventDefault(); setStep(2); }} id="f1">
              <h2 className="serif" style={{ fontSize: 28 }}>Create your account</h2>
              <button type="button" className="btn" style={{ minHeight: 52 }}>Continue with Google</button>
              <span className="muted" style={{ textAlign: 'center', fontSize: 13 }}>or use your email</span>
              <div><label className="lbl" htmlFor="em">Email</label><input id="em" className="input" type="email" placeholder="you@example.com" /></div>
              <div><label className="lbl" htmlFor="pw">Password</label><input id="pw" className="input" type="password" placeholder="At least 8 characters" /></div>
            </form>
          )}
          {step === 2 && (
            <div className="stack g16">
              <h2 className="serif" style={{ fontSize: 28 }}>Where do you post?</h2>
              <p className="soft" style={{ margin: 0 }}>Connect at least one. We only post what you approve.</p>
              {PLATFORMS.map((p) => (
                <div key={p} className="card row g16" style={{ padding: '14px 16px', borderRadius: 16, borderColor: on[p] ? '#2F8F63' : undefined }}>
                  <span style={{ width: 42, height: 42, borderRadius: 12, background: mark[p][1], color: '#fff', fontWeight: 700 }} className="row"><span style={{ margin: 'auto' }}>{mark[p][0]}</span></span>
                  <strong className="grow" style={{ fontSize: 16 }}>{p}</strong>
                  <button className={`btn btn-sm ${on[p] ? '' : 'btn-primary'}`} style={on[p] ? { background: 'var(--ok-bg)', color: 'var(--ok)', borderColor: 'transparent' } : {}} onClick={() => setOn((o) => ({ ...o, [p]: !o[p] }))}>{on[p] ? 'Connected' : 'Connect'}</button>
                </div>
              ))}
            </div>
          )}
          {step === 3 && (
            <div className="stack g16">
              <h2 className="serif" style={{ fontSize: 28 }}>How should your posts sound?</h2>
              <div><label className="lbl" htmlFor="job">What do you do?</label><input id="job" className="input" defaultValue="Freelance mobile developer" /></div>
              <div className="stack g8"><strong style={{ fontSize: 14 }}>Your voice</strong>
                <div className="row wrap g8">{['Confident', 'Friendly', 'Technical', 'Playful'].map((v) => <button key={v} className={`chip ${voice === v ? 'on' : ''}`} style={{ minHeight: 44, fontSize: 15 }} onClick={() => setVoice(v)}>{v}</button>)}</div></div>
              <label className="row g12" style={{ padding: 16, borderRadius: 16, background: '#0F2A1C', border: '1px solid #1F4D35', alignItems: 'flex-start' }}>
                <input type="checkbox" defaultChecked style={{ width: 18, height: 18, marginTop: 2 }} /><span style={{ fontSize: 14, color: '#9FDDBB' }}>Keep client names private unless I mark a project as public.</span>
              </label>
            </div>
          )}
          {step === 4 && (
            <div className="stack g16">
              <h2 className="serif" style={{ fontSize: 28 }}>Here’s a taste of your week</h2>
              <p className="soft" style={{ margin: 0 }}>We wrote three sample posts in your voice. Your real ones come from your work log.</p>
              {samples.map(([w, h, b]) => (
                <div key={h} className="card stack" style={{ padding: 16, borderRadius: 16, gap: 4 }}><span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{w}</span><strong style={{ fontSize: 16 }}>{h}</strong><span className="soft" style={{ fontSize: 14 }}>{b}</span></div>
              ))}
            </div>
          )}
          <div className="row g12" style={{ justifyContent: 'space-between' }}>
            <button className="btn" style={{ opacity: step === 1 ? 0.4 : 1 }} disabled={step === 1} onClick={() => setStep((s) => s - 1)}>Back</button>
            {last ? <Link href="/app" className="btn btn-primary btn-lg" style={{ minHeight: 50 }}>Go to my week</Link>
              : step === 1 ? <button className="btn btn-primary btn-lg" style={{ minHeight: 50 }} type="submit" form="f1">Create account</button>
              : <button className="btn btn-primary btn-lg" style={{ minHeight: 50 }} onClick={() => setStep((s) => s + 1)}>Continue</button>}
          </div>
        </div>
      </main>
    </div>
  );
}
