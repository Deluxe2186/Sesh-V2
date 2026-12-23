'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { Button } from '@/components/ui/button';
import SpotLine from '@/components/line/SpotLine';
import SeshLoader from '@/components/SeshLoader';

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
    return <SeshLoader />;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="type-poster text-balance text-[clamp(2.25rem,7vw,4.5rem)] leading-[0.95]">
        {title}
      </h1>
      <p className="mt-4 max-w-prose text-base text-muted">{description}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild size="lg">
          <Link href="/signup">Get started</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={`/login?redirect=${encodeURIComponent(pathname)}`}>Log in</Link>
        </Button>
      </div>
      <p className="mt-4 text-[15px] text-muted">
        Free, and it takes a minute. You can keep browsing spots without an account.
      </p>
      <SpotLine obstacles={['Bank', 'Rail', 'Stairs', 'Ledge']} draw className="-mx-4 mt-12 sm:mx-0" />
    </div>
  );
}
