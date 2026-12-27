import type { Metadata } from 'next';
import SignInGate from '@/components/SignInGate';

export const metadata: Metadata = {
  title: 'Settings',
  description:
    'Ghost mode, low data mode, theme and privacy settings for Sesh.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SignInGate
      title="Sign in to change your settings"
      description="Settings like ghost mode, notifications and privacy belong to your account. Log in or create an account to change them."
    >
      {children}
    </SignInGate>
  );
}
