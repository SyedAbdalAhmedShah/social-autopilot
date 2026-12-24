import Link from 'next/link';
import Logo from '@/components/Logo';

const steps = [
  ['1', 'Tell us what you did', 'Write a line or two a day, or connect GitHub. Plain words are fine. Client names stay private.'],
  ['2', 'Review your week', 'Every Sunday you get a batch of posts. Edit, rewrite, swap the image, and approve what you like.'],
  ['3', 'We post it for you', 'Approved posts go out on schedule to Instagram, X, Threads and LinkedIn, one after another.'],
];
const features = [
  ['Never start from a blank page', 'Each post opens with a hook, then the story, an image and hashtags, written from your real work.'],
  ['You stay in control', 'Nothing is posted until you approve it. Pause the autopilot any time.'],
  ['See it before it goes live', 'Live previews for every platform, with character limits checked for you.'],
  ['Private by default', 'We hide client names and numbers unless you tell us a project is public.'],
];
const plans = [
  { name: 'Free', price: '$0', per: '', items: ['1 platform', '4 posts a week', 'Review and schedule'], cta: 'Start free', hot: false },
  { name: 'Pro', price: '$19', per: ' / month', items: ['All 4 platforms', '12 posts a week', 'AI images and rewrites', 'GitHub and Upwork sources'], cta: 'Start free trial', hot: true },
  { name: 'Studio', price: '$49', per: ' / month', items: ['Multiple brands', 'Team approvals', 'Priority support'], cta: 'Talk to us', hot: false },
];

export default function Landing() {
  return (
    <div style={{ overflow: 'hidden' }}>
      <header className="row g16 l-head">
        <Logo />
        <nav className="row g24 grow l-nav" aria-label="Site" style={{ marginLeft: 12 }}>
          <a href="#how" className="soft" style={{ fontSize: 15 }}>How it works</a>
          <a href="#pricing" className="soft" style={{ fontSize: 15 }}>Pricing</a>
        </nav>
        <Link href="/signup" className="soft l-signin" style={{ fontSize: 15 }}>Sign in</Link>
        <Link href="/signup" className="btn btn-primary" style={{ minHeight: 44, borderRadius: 12 }}>Start free</Link>
      </header>
      <section className="section" style={{ paddingTop: 56 }}>
        <div className="l-hero">
          <div className="l-glow" />
          <div className="stack g24" style={{ position: 'relative', flex: '1 1 480px' }}>
            <span className="pill pill-accent" style={{ alignSelf: 'flex-start', padding: '7px 14px', fontSize: 13, border: '1px solid #3D3470' }}>For freelancers and people who build in public</span>
            <h1 className="serif h-display">Your week of work, <span style={{ color: 'var(--accent-text)' }}>posted for you.</span></h1>
            <p className="soft" style={{ margin: 0, fontSize: 19, lineHeight: 1.6, maxWidth: 520 }}>Jot down what you did. Every Sunday, Sunday writes your posts with a hook, a story, an image and hashtags. You approve them in ten minutes, and they go out all week.</p>
            <div className="row wrap g12"><Link href="/signup" className="btn btn-primary btn-lg">Start free</Link><a href="#how" className="btn btn-lg">See how it works</a></div>
            <span className="muted" style={{ fontSize: 14 }}>Posts to Instagram, X, Threads and LinkedIn. No card needed to start.</span>
          </div>
          <div style={{ position: 'relative', flex: '1 1 400px', display: 'flex', justifyContent: 'center' }}>
            <div className="card stack g12" style={{ width: '100%', maxWidth: 440, borderRadius: 28, padding: 22, boxShadow: '0 30px 80px rgba(0,0,0,.6)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Monday · 9:00 AM</span><span className="pill pill-ok">Approved</span></div>
              <div className="row g8"><span style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg,#6C4DFF,#B58CFF)' }} /><strong style={{ fontSize: 14 }}>you</strong></div>
              <div className="thumb" style={{ height: 170, background: 'linear-gradient(135deg,#3B2BA8,#8B5CF6)', fontSize: 20 }}>Habit tracker</div>
              <strong style={{ fontSize: 17, lineHeight: 1.3 }}>I shipped dark mode in one evening.</strong>
              <span className="soft" style={{ fontSize: 14 }}>Swapped 40 hard-coded colors for theme tokens, then tested on OLED and light screens. Lesson: set up design tokens first.</span>
              <span style={{ fontSize: 13, color: 'var(--accent-text)' }}>#flutter #buildinpublic #darkmode</span>
              <div className="row wrap g8">{['Instagram', 'X', 'Threads', 'LinkedIn'].map((p) => <span key={p} className="pill" style={{ padding: '6px 12px' }}>{p}</span>)}</div>
            </div>
          </div>
        </div>
      </section>
      <section id="how" className="section stack g32" style={{ paddingTop: 40 }}>
        <div className="stack g8"><span className="eyebrow" style={{ color: 'var(--accent-text)' }}>How it works</span><h2 className="serif" style={{ fontSize: 'clamp(32px,5vw,44px)', lineHeight: 1.1, maxWidth: 640 }}>Three steps. About ten minutes a week.</h2></div>
        <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 20 }}>
          {steps.map(([n, t, b]) => (
            <div key={n} className="card card-lg stack g12">
              <span className="row" style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--accent-bg)', color: 'var(--accent-text)', justifyContent: 'center', fontWeight: 700 }}>{n}</span>
              <h3 style={{ fontSize: 20 }}>{t}</h3><p className="soft" style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>{b}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="section grid-auto" style={{ paddingTop: 0, gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 20 }}>
        {features.map(([t, b]) => (
          <div key={t} className="card card-lg stack g12" style={{ background: 'linear-gradient(160deg,#1B1A27,#14131D)' }}>
            <h3 className="serif" style={{ fontSize: 24 }}>{t}</h3><p className="soft" style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>{b}</p>
          </div>
        ))}
      </section>
      <section id="pricing" className="section stack g32" style={{ paddingTop: 0 }}>
        <div className="stack g8"><span className="eyebrow" style={{ color: 'var(--accent-text)' }}>Pricing</span><h2 className="serif" style={{ fontSize: 'clamp(32px,5vw,44px)', lineHeight: 1.1 }}>Start free. Upgrade when it&apos;s working.</h2><span className="muted" style={{ fontSize: 14 }}>Example pricing. Final plans to be decided.</span></div>
        <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 20, alignItems: 'stretch' }}>
          {plans.map((p) => (
            <div key={p.name} className="card card-lg stack g16" style={p.hot ? { background: 'linear-gradient(160deg,#25203F,#14131D)', border: '1.5px solid var(--accent)' } : {}}>
              <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent-text)' }}>{p.name}</span>
              <span className="serif" style={{ fontSize: 44, lineHeight: 1 }}>{p.price}<span className="muted" style={{ fontFamily: 'Inter', fontSize: 15, fontWeight: 400, letterSpacing: 0 }}>{p.per}</span></span>
              <ul className="soft" style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.9 }}>{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
              <Link href="/signup" className={`btn ${p.hot ? 'btn-primary' : ''}`} style={{ marginTop: 'auto' }}>{p.cta}</Link>
            </div>
          ))}
        </div>
      </section>
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="cta-band">
          <h2 className="serif" style={{ fontSize: 'clamp(30px,5vw,48px)', lineHeight: 1.1, maxWidth: 640, color: '#fff' }}>This Sunday, take ten minutes. Be visible all week.</h2>
          <Link href="/signup" className="btn btn-lg" style={{ background: '#fff', color: '#2A1F6B', border: 0, fontWeight: 600 }}>Start free</Link>
        </div>
      </section>
      <footer className="row wrap g16" style={{ maxWidth: 1240, margin: '0 auto', padding: '0 40px 48px', justifyContent: 'space-between', fontSize: 14, color: 'var(--muted)' }}>
        <span>© Sunday</span><span className="row g24"><span>Privacy</span><span>Terms</span><span>Delete my data</span></span>
      </footer>
    </div>
  );
}
