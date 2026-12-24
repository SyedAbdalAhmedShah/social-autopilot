import Link from 'next/link';
import Logo from '@/components/Logo';

export default function NotFound() {
  return (
    <div className="stack" style={{ minHeight: '100vh', alignItems: 'center', justifyContent: 'center', gap: 20, textAlign: 'center', padding: 24 }}>
      <Logo />
      <h1 className="serif" style={{ fontSize: 'clamp(36px,6vw,56px)' }}>That page took the week off.</h1>
      <p className="soft" style={{ margin: 0, maxWidth: 420 }}>We couldn&apos;t find what you were looking for. Let&apos;s get you back to your week.</p>
      <div className="row wrap g12"><Link href="/app" className="btn btn-primary btn-lg">Go to my week</Link><Link href="/" className="btn btn-lg">Home page</Link></div>
    </div>
  );
}
