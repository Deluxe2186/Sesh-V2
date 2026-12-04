import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description: 'The rules for using Sesh during the free web test.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
