'use client';

import Link from 'next/link';
import AccountMenu from '@/components/AccountMenu';
import ThemeQuickToggle from '@/components/ThemeQuickToggle';
import { useAuth } from '@/components/AuthProvider';
import { useEffect, useState } from 'react';

export default function MarketingNav() {
  const { ready } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Until we know who this is, show the logo and links only.
  const known = ready && mounted;

  return (
    <header className="nav-drop-in sticky top-[calc(0.75rem+env(safe-area-inset-top))] z-50 mx-auto mt-[calc(0.75rem+env(safe-area-inset-top))] flex w-[calc(100%-1.5rem)] max-w-6xl items-center gap-6 rounded-full border bg-surface py-1.5 pl-5 pr-1.5 shadow-lg">
      <Link
        href="/"
        className="type-poster flex min-h-[44px] items-center text-[22px] leading-none"
        aria-label="Sesh home"
      >
        sesh<span className="text-[color:var(--accent)]">.</span>
      </Link>
      <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
        {[
          ['/explore', 'Map'],
          ['/#how-it-works', 'How it works'],
          ['/#for-brands', 'For brands'],
        ].map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="flex h-11 items-center rounded-full px-4 text-sm font-semibold text-muted transition-colors hover:bg-secondary hover:text-foreground"
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex min-h-[44px] items-center gap-1">
        {known && (
          <>
            <ThemeQuickToggle />
            <AccountMenu />
          </>
        )}
      </div>
    </header>
  );
}
