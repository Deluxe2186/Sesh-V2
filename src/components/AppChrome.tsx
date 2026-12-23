'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, WifiOff, X } from 'lucide-react';
import { getSpotSearchIndex, type SpotSearchEntry } from '@/lib/api.client';
import { useSearch } from '@/lib/search';
import { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import UrlQuery from '@/components/UrlQuery';
import AccountMenu from '@/components/AccountMenu';
import MobileTabBar from '@/components/MobileTabBar';
import GhostModeToggle from '@/components/GhostModeToggle';
import WelcomeTour from '@/components/WelcomeTour';
import ThemeQuickToggle from '@/components/ThemeQuickToggle';
import { useAuth } from '@/components/AuthProvider';
import { useSettings } from '@/lib/settings';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { settings } = useSettings();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { setQuery: setSharedQuery } = useSearch();
  const searchRef = useRef<HTMLInputElement | null>(null);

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

  return (
    <div className="flex min-h-[100dvh]">
      <UrlQuery onChange={onUrlQuery} />
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col transition-all duration-300',
          fullMap ? 'relative h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
        )}
      >
        <header
          className={cn(
            'z-[60] flex shrink-0 items-center gap-2 lg:gap-4',
            fullMap ? 'absolute inset-x-0' : 'sticky',
            'nav-drop-in mx-3 rounded-full border bg-surface/90 py-2 pl-5 pr-2 shadow-lg backdrop-blur-md lg:pointer-events-none lg:mx-6 lg:justify-end lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none',
            fullMap
              ? 'top-[calc(0.75rem+env(safe-area-inset-top))] lg:top-4'
              : 'top-[calc(0.75rem+env(safe-area-inset-top))] mt-[calc(0.75rem+env(safe-area-inset-top))] lg:top-4 lg:mt-4'
          )}
        >
          {/* Mobile: logo, expanding search */}
          {!searchOpen && (
            <Link
              href="/"
              prefetch={false}
              className="text-xl font-bold font-display lg:hidden"
            >
              sesh<span className="text-accent">.</span>
            </Link>
          )}
          {searchOpen && (
            <form onSubmit={handleSearch} className="relative flex-1 lg:hidden">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                ref={searchRef}
                type="search"
                autoFocus
                aria-label="Search spots in Lagos"
                placeholder="Search spots in Lagos"
                value={searchQuery}
                onChange={handleSearchChange}
                onKeyDown={handleKeyDown}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setShowSuggestions(false)}
                className="h-11 w-full rounded-full border bg-surface pl-10 pr-4 text-base outline-none focus:border-accent"
              />
              {renderSuggestions()}
            </form>
          )}
          <button
            type="button"
            aria-label={searchOpen ? 'Close search' : 'Search spots'}
            onClick={() => setSearchOpen((v) => !v)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-surface lg:hidden"
          >
            {searchOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </button>

          {/* Desktop: a small centred pill holding the logo and search */}
          <div className="pointer-events-auto absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-full border bg-surface/90 py-1.5 pl-5 pr-1.5 shadow-lg backdrop-blur-md lg:flex">
            <Link href="/" prefetch={false} className="font-display text-xl font-bold leading-none" aria-label="Sesh home">
              sesh<span className="text-accent">.</span>
            </Link>
            <form onSubmit={handleSearch} className="relative w-64 xl:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                aria-label="Search spots in Lagos"
                placeholder="Search spots in Lagos"
                value={searchQuery}
                onChange={handleSearchChange}
                onKeyDown={handleKeyDown}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setShowSuggestions(false)}
                className="h-9 w-full rounded-full border bg-surface pl-10 pr-4 text-sm outline-none focus:border-accent"
              />
              {renderSuggestions()}
            </form>
          </div>
          <div
            className={cn(
              'items-center gap-2 lg:ml-auto lg:flex lg:gap-3',
              searchOpen ? 'hidden' : 'ml-auto flex',
              'lg:pointer-events-auto lg:rounded-full lg:border lg:bg-surface/90 lg:px-2 lg:py-1.5 lg:shadow-lg lg:backdrop-blur-md'
            )}
          >
            {settings.lowDataMode && (
              <Badge variant="secondary" className="gap-1 text-xs">
                <WifiOff className="h-3 w-3" />
                Low data
              </Badge>
            )}
            <GhostModeToggle />
            <div className="hidden lg:block">
              <ThemeQuickToggle />
            </div>
            <AccountMenu className="lg:h-9 lg:w-9" />
          </div>
        </header>
        <main
          className={
            fullMap
              ? 'absolute inset-0 flex flex-col overflow-hidden'
              : 'flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 lg:px-6 lg:pb-28 lg:pt-8'
          }
        >
          {children}
        </main>
        <MobileTabBar />
        <WelcomeTour />
      </div>
    </div>
  );
}