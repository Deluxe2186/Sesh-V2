'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

/**
 * The signed-in avatar and its account menu. Shared by the app chrome and the
 * marketing nav so both show the same thing.
 *
 * Guests get no menu (there is no account to show): just "Log in" and
 * "Get started". `className` sizes the avatar only.
 */
export default function AccountMenu({ className }: { className?: string }) {
  const { user, ready } = useAuth();

  // Same footprint while we find out who this is, so nothing jumps.
  if (!ready) {
    return (
      <span
        aria-hidden="true"
        className={cn('block h-11 w-11 rounded-full bg-secondary', className)}
      />
    );
  }
  if (!user) return <GuestActions />;
  return <SignedInMenu user={user} className={className} />;
}

function GuestActions() {
  const pathname = usePathname();
  // Come back to this page after logging in.
  const loginHref =
    pathname && pathname !== '/' ? `/login?redirect=${encodeURIComponent(pathname)}` : '/login';
  return (
    <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
      <Link
        href={loginHref}
        className="flex h-11 items-center whitespace-nowrap rounded-full px-1.5 text-[13px] font-semibold text-foreground sm:text-sm transition-colors hover:bg-secondary sm:px-3 lg:h-9"
      >
        Log in
      </Link>
      <Link
        href="/signup"
        className="flex h-11 items-center whitespace-nowrap rounded-full bg-accent px-3 text-[13px] font-semibold sm:text-sm text-accent-foreground press-scale sm:px-4 lg:h-9"
      >
        Get started
      </Link>
    </div>
  );
}

function SignedInMenu({
  user,
  className,
}: {
  user: NonNullable<ReturnType<typeof useAuth>['user']>;
  className?: string;
}) {
  const { logOut } = useAuth();

  const displayName = user.name || user.handle;
  const handle = user.handle;
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function handleLogOut() {
    await logOut();
    // A full page load, so nothing fetched while logged in is reused.
    window.location.assign('/login');
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground press-scale',
            className
          )}
          title={`@${handle}`}
        >
          {initials}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">{displayName}</span>
          <span className="text-xs font-normal text-muted">@{handle}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <Link href="/profile">
          <DropdownMenuItem>Profile</DropdownMenuItem>
        </Link>
        <Link href="/settings">
          <DropdownMenuItem>Settings</DropdownMenuItem>
        </Link>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogOut} className="text-muted">
          <LogOut className="mr-2 h-4 w-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
