'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Button } from '@/components/ui/button';

/**
 * Shows its children to signed-in skaters. Guests get a short explanation and
 * the way in instead, still inside the app with the tab bar, rather than
 * being thrown onto the login screen.
 */
export default function SignInGate({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const { user, ready } = useAuth();
  const pathname = usePathname() ?? '/explore';

  if (user) return <>{children}</>;

  if (!ready) {
    return (
      <div className="flex h-[60vh] items-center justify-center" aria-busy="true">
        <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-[20px] border bg-surface p-8 text-center shadow-sm animate-fade-in-up">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent">
          <Lock className="h-6 w-6" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted">{description}</p>
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild className="w-full rounded-full press-scale">
            <Link href="/signup">Get started</Link>
          </Button>
          <Button asChild variant="outline" className="w-full rounded-full press-scale">
            <Link href={`/login?redirect=${encodeURIComponent(pathname)}`}>Log in</Link>
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted">
          Free, and it takes a minute. You can keep browsing spots without an account.
        </p>
      </div>
    </div>
  );
}
