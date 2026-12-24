import AppNav from '@/components/AppNav';
import { StoreProvider } from '@/lib/store';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <AppNav />
      <main id="content">{children}</main>
    </StoreProvider>
  );
}
