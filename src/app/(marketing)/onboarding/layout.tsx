import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Set up your profile',
  description: 'Choose your stance and skill level to get started with Sesh.',
};

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}