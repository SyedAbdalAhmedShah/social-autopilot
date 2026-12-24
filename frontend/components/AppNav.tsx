'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from './Logo';
import { useStore } from '@/lib/store';

const links = [
  { href: '/app', label: 'This week', short: 'This week' },
  { href: '/app/log', label: 'Work log', short: 'Log' },
  { href: '/app/review', label: 'Review', short: 'Review' },
  { href: '/app/calendar', label: 'Calendar', short: 'Calendar' },
  { href: '/app/settings', label: 'Settings', short: 'Settings' },
];
export default function AppNav() {
  const path = usePathname();
  const { approvedCount, posts, autopilot } = useStore();
  const left = posts.length - approvedCount;
  const active = (h: string) => (h === '/app' ? path === '/app' : path.startsWith(h));
  return (
    <>
      <header className="topbar">
        <Logo href="/app" />
        <nav className="nav" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={active(l.href) ? 'active' : ''}>
              {l.label}{l.href === '/app/review' && left > 0 && <span className="badge">{left}</span>}
            </Link>
          ))}
        </nav>
        <div className="row g12">
          <span className="row g8 status soft" style={{ fontSize: 13 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: autopilot ? '#74E6AE' : '#4A4666' }} />
            {autopilot ? 'Autopilot on' : 'Autopilot paused'}
          </span>
          <Link href="/app/settings" className="avatar" aria-label="Settings">S</Link>
        </div>
      </header>
      <nav className="tabbar" aria-label="Tabs">
        {[links[0], links[1], links[2], links[3]].map((l) => (
          <Link key={l.href} href={l.href} className={active(l.href) ? 'active' : ''}><i />{l.short}</Link>
        ))}
      </nav>
    </>
  );
}
