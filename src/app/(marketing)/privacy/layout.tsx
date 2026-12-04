import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What Sesh collects, who else handles it, and how to have it deleted.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
