'use client';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { DAYS } from '@/lib/data';

export default function Calendar() {
  const { posts, approvedCount, weekDates, weekLabel, slotLabels } = useStore();
  const left = posts.length - approvedCount;
  const cell = (d: number, t: string) => posts.find((p) => p.day === d && p.time === t);
  return (
    <div className="container stack" style={{ maxWidth: 1360, gap: 24 }}>
      <div className="row wrap g16" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="stack g8">
          <h1 className="serif" style={{ fontSize: 'clamp(28px,4vw,36px)', lineHeight: 1.1 }}>{weekLabel}</h1>
          <span className="soft" style={{ fontSize: 15 }}>Approved posts go out on time, one platform after another.</span>
        </div>
        <div className="row wrap g8">
          <span className="pill pill-accent" style={{ padding: '7px 14px', fontSize: 13 }}>{approvedCount} scheduled</span>
          <span className="pill pill-warn" style={{ padding: '7px 14px', fontSize: 13 }}>{left} need review</span>
          <Link href="/app/review" className="btn btn-primary">Review now</Link>
        </div>
      </div>
      <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
        <div className="cal">
          <div />
          {DAYS.map((d, i) => <div key={d} className="stack" style={{ padding: '4px 4px 8px' }}><span className="eyebrow">{d}</span><span className="serif" style={{ fontSize: 26, lineHeight: 1.1 }}>{weekDates[i]}</span></div>)}
          {slotLabels.map((t) => (
            <div key={t} style={{ display: 'contents' }}>
              <div className="muted" style={{ fontSize: 13, fontWeight: 600, paddingTop: 14 }}>{t}</div>
              {DAYS.map((_, d) => {
                const p = cell(d, t);
                if (!p) return <div key={d} className="cell open"><span style={{ fontSize: 12, fontWeight: 600 }}>Open slot</span><span style={{ fontSize: 13 }}>+ Add a post</span></div>;
                return (
                  <Link key={d} href={`/app/review?post=${p.id}`} className={`cell ${p.approved ? 'sch' : 'rev'}`}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: p.approved ? 'var(--accent-text)' : 'var(--warn)' }}>{p.approved ? 'Scheduled' : 'Needs review'}</span>
                    <span style={{ fontSize: 13, lineHeight: 1.4 }}>{p.hook}</span>
                    <span className="muted" style={{ fontSize: 11, fontWeight: 600, marginTop: 'auto' }}>IG · X · Threads · LinkedIn</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
