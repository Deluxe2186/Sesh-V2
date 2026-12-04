import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Review queue',
  // Not for the public, and not worth a crawler's time either.
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
