'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { DAYS, PLATFORMS } from '@/lib/data';

export default function Home() {
  const { posts, approvedCount, entries, accounts, weekLabel, generate, problems, expiring, retryPost, autopilot, settings } = useStore();
  const [retrying, setRetrying] = useState(0);
  const retry = async (id: number) => { setRetrying(id); try { await retryPost(id); } catch {} finally { setRetrying(0); } };
  const [busy, setBusy] = useState(false);
  const draft = async () => { setBusy(true); try { await generate(); } catch {} finally { setBusy(false); } };
  const total = posts.length;
  const left = total - approvedCount;
  const pct = total ? Math.round((approvedCount / total) * 100) : 0;
  const connected = PLATFORMS.filter((p) => accounts[p]).length;
  const upcoming = posts.filter((p) => p.approved).slice(0, 3);
  const steps = [
    { t: 'Log your work', n: `${entries.length} entries this week`, s: entries.length ? 'done' : 'now' },
    { t: 'Drafts are ready', n: total ? `${total} posts written for you` : 'Generate them when your log is ready', s: total ? 'done' : entries.length ? 'now' : 'todo' },
    { t: 'Review and approve', n: !total ? 'Nothing to review yet' : left ? `${left} left, about ${Math.max(2, left)} minutes` : 'All approved', s: !total ? 'todo' : left ? 'now' : 'done' },
    { t: 'Posts go out on schedule', n: 'One platform after another', s: total && !left ? 'now' : 'todo' },
  ];
  return (
    <div className="container stack g24" style={{ gap: 28 }}>
      <section className="hero-card">
        <div className="stack g16" style={{ flex: '1 1 440px' }}>
          <span className="eyebrow">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span>
          <h1 className="serif" style={{ fontSize: 'clamp(32px,5vw,44px)', lineHeight: 1.1, maxWidth: 560 }}>
            {!total ? 'Log your week, then let Claude draft it.' : left ? 'Your week is drafted. Ten minutes to approve it.' : 'All set. Your week is ready to go.'}
          </h1>
          <p className="soft" style={{ margin: 0, fontSize: 16, maxWidth: 520 }}>
            {total ? `We turned your work log into ${total} posts for ${weekLabel}. Review them, tweak what you like, and Sunday takes care of the rest.`
              : `Write a few lines about what you worked on. When you're ready, we draft your posts for ${weekLabel}.`}
          </p>
          <div className="stack g8" style={{ maxWidth: 480 }}>
            <div className="row" style={{ justifyContent: 'space-between', fontSize: 14 }}>
              <strong>{approvedCount} of {total} approved</strong><span className="muted">{left} to go</span>
            </div>
            <div className="bar" style={{ height: 10 }}><span style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="row wrap g12" style={{ marginTop: 4 }}>
            {total > 0 && <Link href="/app/review" className="btn btn-primary btn-lg">{left ? 'Start reviewing' : 'See your posts'}</Link>}
            <Link href="/app/log" className="btn btn-lg">Add to this week&apos;s log</Link>
            <button className={`btn btn-lg ${total ? '' : 'btn-primary'}`} onClick={draft} disabled={busy || !entries.length}>
              {busy ? 'Writing your posts… about a minute' : total ? 'Draft next week' : 'Generate drafts'}
            </button>
          </div>
        </div>
        <ol className="steps" style={{ flex: '0 1 360px', minWidth: 260, alignSelf: 'center' }}>
          {steps.map((s, i) => (
            <li key={s.t} className={s.s === 'now' ? 'now' : ''}>
              <span className={`dot ${s.s}`}>{s.s === 'done' ? '✓' : i + 1}</span>
              <div className="stack"><strong style={{ fontSize: 15 }}>{s.t}</strong><span className="muted" style={{ fontSize: 13 }}>{s.n}</span></div>
            </li>
          ))}
        </ol>
      </section>
      <section className="grid-auto">
        {[[String(total), 'Posts drafted'], [String(approvedCount), 'Approved'], ['4', 'Platforms planned'], [`${connected} of 4`, 'Accounts connected']].map(([n, l]) => (
          <div key={l} className="card"><div className="serif" style={{ fontSize: 36, lineHeight: 1 }}>{n}</div><div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{l}</div></div>
        ))}
      </section>
      <div className="row wrap g24" style={{ alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: '2 1 460px', minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
            <h2 style={{ fontSize: 18 }}>Going out next</h2><Link href="/app/calendar" style={{ fontSize: 14, color: 'var(--accent-text)', fontWeight: 500 }}>Open calendar</Link>
          </div>
          {upcoming.length === 0 && <p className="muted">Nothing approved yet. Approve a post and it shows up here.</p>}
          {upcoming.map((p) => (
            <div key={p.id} className="row wrap g16" style={{ padding: '14px 0', borderTop: '1px solid var(--line)' }}>
              <div style={{ flex: '0 0 96px' }}><strong style={{ fontSize: 14 }}>{DAYS[p.day]}</strong><div className="muted" style={{ fontSize: 13 }}>{p.time}</div></div>
              <span style={{ flex: '1 1 220px', fontSize: 15 }}>{p.hook}</span>
              <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>IG · X · Threads · LinkedIn</span>
            </div>
          ))}
        </section>
        <section className="card" style={{ flex: '1 1 300px', minWidth: 0, background: '#221A0A', borderColor: 'var(--warn-line)' }}>
          <h2 style={{ fontSize: 18, color: '#F5D98A', marginBottom: 12 }}>Needs your attention</h2>
          <div className="stack g12">
            {problems.map((x) => (
              <div key={x.id} className="card stack g8" style={{ padding: 14, borderRadius: 14 }}>
                <strong style={{ fontSize: 15 }}>{x.failed ? 'Post failed' : 'Post is retrying'} · <span className="muted" style={{ fontWeight: 500 }}>{x.when}</span></strong>
                <span style={{ fontSize: 14 }}>{x.hook}</span>
                <span style={{ fontSize: 13, color: x.failed ? 'var(--danger)' : 'var(--warn)', overflowWrap: 'anywhere' }}>{x.reason}</span>
                {x.failed && <button className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => retry(x.id)} disabled={retrying === x.id}>{retrying === x.id ? 'Retrying…' : 'Retry'}</button>}
              </div>
            ))}
            {expiring.map((a) => (
              <Alert key={a.platform} title={a.days < 0 ? `${a.platform} login expired` : `${a.platform} login expires in ${a.days} day${a.days === 1 ? '' : 's'}`}
                note={`Reconnect it or its posts will fail: cd backend && .venv/bin/python -m app.connect ${a.platform.toLowerCase()}`} cta="See accounts" />
            ))}
            {!problems.length && !expiring.length && <p className="soft" style={{ margin: 0 }}>Nothing needs attention.{autopilot ? ` Autopilot drafts your next week every ${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][settings.genDay]}.` : ''}</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
function Alert({ title, note, cta }: { title: string; note: string; cta: string }) {
  return (
    <div className="card stack g8" style={{ padding: 14, borderRadius: 14 }}>
      <strong style={{ fontSize: 15 }}>{title}</strong><span className="muted" style={{ fontSize: 13 }}>{note}</span>
      <Link href="/app/settings" style={{ fontSize: 14, fontWeight: 600, color: 'var(--accent-text)' }}>{cta}</Link>
    </div>
  );
}
