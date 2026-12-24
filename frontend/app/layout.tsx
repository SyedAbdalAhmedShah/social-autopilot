import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sunday: your week of work, posted for you',
  description: 'Log what you did. Sunday writes your posts, you approve them, and they go out all week.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@500;600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body><a href="#content" className="skip">Skip to content</a>{children}</body>
    </html>
  );
}
