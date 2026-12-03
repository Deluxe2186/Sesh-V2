'use client';

import Link from 'next/link';
import ThemeQuickToggle from '@/components/ThemeQuickToggle';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/AuthProvider';
import { useEffect, useState } from 'react';

export default function MarketingNav() {
  const { user, ready } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // During SSR and before auth is ready, show only logo
  if (!ready || !mounted) {
    return (
      <header className="nav-drop-in sticky top-[calc(0.75rem+env(safe-area-inset-top))] z-50 mx-auto mt-[calc(0.75rem+env(safe-area-inset-top))] w-[calc(100%-1.5rem)] max-w-6xl rounded-full border bg-surface/90 shadow-lg backdrop-blur-md">
        <div className="flex h-16 w-full items-center pl-5 pr-2.5 sm:pl-7 sm:pr-3">
          <Link href="/" className="text-2xl font-bold font-display press-scale transition-colors duration-fast hover:text-accent" aria-label="Sesh home">
            sesh<span className="text-accent">.</span>
          </Link>
        </div>
      </header>
    );
  }

  // After hydration, show appropriate state based on user
  // Show login/get started when user is null (not logged in)
  const isLoggedIn = !!user;

  return (
    <header className="nav-drop-in sticky top-[calc(0.75rem+env(safe-area-inset-top))] z-50 mx-auto mt-[calc(0.75rem+env(safe-area-inset-top))] w-[calc(100%-1.5rem)] max-w-6xl rounded-full border bg-surface/90 shadow-lg backdrop-blur-md">
      <div className="flex h-16 w-full items-center pl-5 pr-2.5 sm:pl-7 sm:pr-3">
        <Link href="/" className="text-2xl font-bold font-display press-scale transition-colors duration-fast hover:text-accent" aria-label="Sesh home">
          sesh<span className="text-accent">.</span>
        </Link>
        <nav className="ml-8 hidden items-center gap-6 md:flex animate-stagger-fade-in" role="navigation" aria-label="Main navigation">
          <a
            href="/#how-it-works"
            className="text-sm font-medium text-muted hover:text-foreground transition-colors duration-fast relative after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:bg-accent after:origin-bottom-right after:transition-transform after:duration-fast hover:after:w-full hover:after:origin-bottom-left press-scale"
          >
            How it works
          </a>
          <a
            href="/#for-brands"
            className="text-sm font-medium text-muted hover:text-foreground transition-colors duration-fast relative after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:bg-accent after:origin-bottom-right after:transition-transform after:duration-fast hover:after:w-full hover:after:origin-bottom-left press-scale"
          >
            For brands
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-3 animate-stagger-fade-in" style={{ animationDelay: '200ms' }}>
          <div className="hidden sm:block">
            <ThemeQuickToggle />
          </div>
          {isLoggedIn ? (
            <Link href="/explore" className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground press-scale" title={`@${user.handle}`}>
              {user.name
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" className="rounded-full press-scale">Log in</Button>
              </Link>
              <Link href="/signup">
                <Button className="rounded-full press-scale">Get started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}