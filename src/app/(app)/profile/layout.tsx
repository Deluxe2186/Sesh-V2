import type { Metadata } from 'next';
import SignInGate from '@/components/SignInGate';

export const metadata: Metadata = {
  title: 'Your profile',
  description:
    'Your skater profile, sessions, spots and tricks on Sesh.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SignInGate
      title="Sign in to see your profile"
      description="Your profile shows your sessions, the spots you have added and your skater details. Log in or create an account to see it."
    >
      {children}
    </SignInGate>
  );
}
