import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Set a new password',
  description: 'Reset the password on your Sesh account.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
