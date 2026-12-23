'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, WifiOff, X } from 'lucide-react';
import { getSpotSearchIndex, type SpotSearchEntry } from '@/lib/api.client';
import { useSearch } from '@/lib/search';
import { useState, useEffect, useMemo, useCallback } from 'react';
import UrlQuery from '@/components/UrlQuery';
import AccountMenu from '@/components/AccountMenu';
import MobileTabBar from '@/components/MobileTabBar';
import GhostModeToggle from '@/components/GhostModeToggle';
import WelcomeTour from '@/components/WelcomeTour';
import ThemeQuickToggle from '@/components/ThemeQuickToggle';
import { useAuth } from '@/components/AuthProvider';
import { useSettings } from '@/lib/settings';
import { MAIN_LINKS, isActiveLink } from '@/lib/nav';
import { cn } from '@/lib/utils';

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { settings } = useSettings();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { setQuery: setSharedQuery } = useSearch();

  // On Explore and Heatmap the map fills the screen and everything else floats over it.
  const fullMap = pathname === '/explore' || pathname === '/heatmap';

  // Guard: redirect to onboarding if signed in but missing stance/level
  // (except on onboarding page itself, login, signup, and marketing pages)
  useEffect(() => {
    const isAuthPage = pathname === '/login' || pathname === '/signup';
    const isOnboardingPage = pathname === '/onboarding';
    const isMarketingPage = pathname === '/';
    const isAppPage = pathname.startsWith('/explore') ||
                       pathname.startsWith('/heatmap') ||
                       pathname.startsWith('/add-spot') ||
                       pathname.startsWith('/profile') ||
                       pathname.startsWith('/settings') ||
                       pathname.startsWith('/spot/');

    if (user && !isAuthPage && !isOnboardingPage && !isMarketingPage && isAppPage) {
      if (!user.onboardingCompleted) {
        // Check if onboarding was skipped
        const skipped = typeof window !== 'undefined' && localStorage.getItem('sesh-onboarding-skipped') === 'true';
        if (!skipped) {
          router.push('/onboarding');
        }
      }
    }
  }, [user, pathname, router]);

  // Initialize search query from URL params (see <UrlQuery> below)
  const onUrlQuery = useCallback(
    (q: string) => {
      if (!q) return;
      setSharedQuery(q);
      setSearchQuery(q);
    },
    [setSharedQuery]
  );

  // Suggestions come from a list fetched once, so typing filters locally with
  // no network and no delay.
  const [index, setIndex] = useState<SpotSearchEntry[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getSpotSearchIndex().then((entries) => {
      if (!cancelled) setIndex(entries);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const starts: SpotSearchEntry[] = [];
    const contains: SpotSearchEntry[] = [];
    for (const entry of index) {
      const name = entry.name.toLowerCase();
      const area = entry.area.toLowerCase();
      if (name.startsWith(q)) starts.push(entry);
      else if (name.includes(q) || area.includes(q)) contains.push(entry);
      if (starts.length >= 6) break;
    }
    return [...starts, ...contains].slice(0, 6);
  }, [searchQuery, index]);

  function pickSuggestion(entry: SpotSearchEntry) {
    setShowSuggestions(false);
    setSearchOpen(false);
    router.push(`/spot/${entry.id}`);
  }

  function renderSuggestions() {
    if (!showSuggestions || suggestions.length === 0) return null;
    return (
      <ul
        role="listbox"
        aria-label="Matching spots"
        className="absolute left-0 right-0 top-full z-[75] mt-2 overflow-hidden rounded-[16px] border bg-surface shadow-xl"
      >
        {suggestions.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              role="option"
              aria-selected={false}
              // onMouseDown, because onBlur would close the list before a
              // click could land.
              onMouseDown={(e) => {
                e.preventDefault();
                pickSuggestion(entry);
              }}
              className="flex w-full min-h-[44px] items-center justify-between gap-3 px-4 py-2 text-left text-sm hover:bg-secondary"
            >
              <span className="truncate font-medium">{entry.name}</span>
              <span className="shrink-0 text-xs text-muted">{entry.area}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const query = searchQuery.trim();
    setSharedQuery(query);
    setShowSuggestions(false);
    if (query) {
      router.push(`/explore?q=${encodeURIComponent(query)}`);
    } else {
      router.push('/explore');
    }
    setSearchOpen(false);
  }

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setSearchQuery(value);
    setShowSuggestions(true);
    // Filters the list behind as you type, with no server round-trip.
    setSharedQuery(value);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      handleSearch(e as unknown as React.FormEvent);
    }
  }

  function renderSearchInput(options: { expanding?: boolean } = {}) {
    return (
      <form onSubmit={handleSearch} role="search" className="relative w-full">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          autoFocus={options.expanding}
          aria-label="Search spots in Lagos"
          placeholder="Search spots"
          value={searchQuery}
          onChange={handleSearchChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setShowSuggestions(false)}
          className="h-11 w-full rounded-full bg-secondary pl-11 pr-4 text-base text-foreground outline-none transition-shadow placeholder:text-muted focus-visible:ring-2 focus-visible:ring-foreground lg:text-sm"
        />
        {renderSuggestions()}
      </form>
    );
  }

  const wordmark = (
    <Link
      href="/"
      prefetch={false}
      aria-label="Sesh home"
      className="type-poster flex min-h-[44px] items-center text-[22px] leading-none"
    >
      sesh<span className="text-[color:var(--accent)]">.</span>
    </Link>
  );

  return (
    <div className="flex min-h-[100dvh]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-foreground focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-background"
      >
        Skip to content
      </a>
      <UrlQuery onChange={onUrlQuery} />
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col',
          fullMap ? 'relative h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
        )}
      >
        <header
          className={cn(
            'nav-drop-in z-[60] mx-3 flex shrink-0 items-center gap-2 rounded-full border bg-surface py-1.5 pl-5 pr-1.5 shadow-lg lg:mx-6 lg:gap-6',
            'top-[calc(0.75rem+env(safe-area-inset-top))] lg:top-4',
            fullMap
              ? 'absolute inset-x-0'
              : 'sticky mt-[calc(0.75rem+env(safe-area-inset-top))] lg:mt-4'
          )}
        >
          {/* On phones the open search field takes the wordmark's place. */}
          <div className={searchOpen ? 'hidden lg:block' : undefined}>{wordmark}</div>

          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {MAIN_LINKS.map((link) => {
                const active = isActiveLink(link.href, pathname);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      data-tour={link.tour}
                      className={cn(
                        'flex h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors',
                        active
                          ? 'bg-foreground text-background'
                          : 'text-muted hover:bg-secondary hover:text-foreground'
                      )}
                    >
                      {link.longLabel ?? link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {searchOpen && (
            <div className="-ml-3 min-w-0 flex-1 lg:hidden">
              {renderSearchInput({ expanding: true })}
            </div>
          )}
          <button
            type="button"
            aria-label={searchOpen ? 'Close search' : 'Search spots'}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((v) => !v)}
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-secondary lg:hidden',
              !searchOpen && 'ml-auto'
            )}
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          <div className="ml-auto hidden w-64 lg:block xl:w-80">{renderSearchInput()}</div>

          <div className={cn('items-center gap-1 lg:flex', searchOpen ? 'hidden' : 'flex')}>
            {settings.lowDataMode && (
              <span
                className="flex h-11 items-center gap-1.5 px-2 text-xs font-semibold text-muted"
                title="Low data mode is on"
              >
                <WifiOff className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Low data</span>
              </span>
            )}
            <GhostModeToggle />
            <div className="hidden lg:block">
              <ThemeQuickToggle />
            </div>
            <AccountMenu />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className={cn(
            'outline-none',
            fullMap
              ? 'absolute inset-0 flex flex-col overflow-hidden'
              : 'flex-1 px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 lg:px-6 lg:pb-20 lg:pt-10'
          )}
        >
          {children}
        </main>
        <MobileTabBar />
        <WelcomeTour />
      </div>
    </div>
  );
}
