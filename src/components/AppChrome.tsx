'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LogOut, Search, WifiOff, X, Menu, LayoutDashboard, Flame, Plus, Settings, User } from 'lucide-react';
import { useRef, useState, useEffect } from 'react';
import MobileTabBar from '@/components/MobileTabBar';
import GhostModeToggle from '@/components/GhostModeToggle';
import ThemeQuickToggle from '@/components/ThemeQuickToggle';
import { useAuth } from '@/components/AuthProvider';
import { useSettings } from '@/lib/settings';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/explore', label: 'Explore', icon: LayoutDashboard },
  { href: '/heatmap', label: 'Heatmap', icon: Flame },
  { href: '/add-spot', label: 'Add a spot', icon: Plus },
  { href: '/profile', label: 'Profile', icon: User },
];

const SETTINGS_ITEM = { href: '/settings', label: 'Settings', icon: Settings };

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, logOut } = useAuth();
  const { settings } = useSettings();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const displayName = user?.name ?? 'Guest';
  const handle = user?.handle ?? 'guest';
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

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

  // Initialize search query from URL params
  useEffect(() => {
    const q = searchParams.get('q');
    if (q) setSearchQuery(q);
  }, [searchParams]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const query = searchQuery.trim();
    if (query) {
      router.push(`/explore?q=${encodeURIComponent(query)}`);
    } else {
      router.push('/explore');
    }
    setSearchOpen(false);
  }

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearchQuery(e.target.value);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      handleSearch(e as unknown as React.FormEvent);
    }
  }

  async function handleLogOut() {
    await logOut();
    router.push('/login');
  }

  return (
    <div className="flex min-h-[100dvh]">
      {/* Collapsible Sidebar - Desktop only (hidden on mobile, MobileTabBar handles mobile nav) */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 border-r bg-surface px-4 py-6 transition-all duration-300 ease-in-out flex flex-col hidden lg:flex',
          sidebarCollapsed ? 'w-16' : 'w-[240px]'
        )}
      >
        {/* Hamburger/Close button at top */}
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className={cn(
            'absolute top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-surface border border-border shadow-lg transition-all duration-300 hover:bg-surface-elevated',
          )}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
        >
          {sidebarCollapsed ? (
            <Menu className="h-5 w-5 text-muted" />
          ) : (
            <X className="h-5 w-5 text-muted" />
          )}
        </button>

        {/* Logo - above nav items when expanded, shrinks when collapsed */}
        <Link
          href="/"
          className={cn(
            'mb-6 px-2 text-2xl font-bold font-display transition-all duration-300 flex items-center gap-2',
            sidebarCollapsed && 'justify-center px-0',
            !sidebarCollapsed && 'flex-col items-start'
          )}
          aria-label="Sesh home"
        >
          {sidebarCollapsed ? (
            <span className="text-accent text-3xl">.</span>
          ) : (
            <>
              <span className="text-accent text-2xl">sesh</span>
              <span className="text-accent text-2xl">.</span>
            </>
          )}
        </Link>

        {/* Navigation */}
        <nav className="flex flex-col gap-1 flex-1" role="navigation" aria-label="Main navigation">
          {/* Main navigation items */}
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  className={cn(
                    'flex items-center gap-3 rounded-full px-4 py-2 text-sm font-medium transition-all duration-300',
                    active
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted hover:bg-background hover:text-foreground',
                    sidebarCollapsed && 'justify-center px-0'
                  )}
                  aria-current={active ? 'page' : undefined}
                  aria-label={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                  <span className={cn('transition-all duration-300', sidebarCollapsed && 'hidden')}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Settings at bottom, separated */}
          <div className="pt-4 border-t border-border">
            {(() => {
              const active = pathname.startsWith(SETTINGS_ITEM.href);
              const Icon = SETTINGS_ITEM.icon;
              return (
                <Link
                  href={SETTINGS_ITEM.href}
                  prefetch={false}
                  className={cn(
                    'flex items-center gap-3 rounded-full px-4 py-2 text-sm font-medium transition-all duration-300',
                    active
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted hover:bg-background hover:text-foreground',
                    sidebarCollapsed && 'justify-center px-0'
                  )}
                  aria-current={active ? 'page' : undefined}
                  aria-label={sidebarCollapsed ? SETTINGS_ITEM.label : undefined}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                  <span className={cn('transition-all duration-300', sidebarCollapsed && 'hidden')}>
                    {SETTINGS_ITEM.label}
                  </span>
                </Link>
              );
            })()}
          </div>
        </nav>
      </aside>

      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col transition-all duration-300',
          sidebarCollapsed ? 'lg:ml-[64px]' : 'lg:ml-[240px]',
          pathname === '/explore' ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
        )}
      >
        <header className="sticky top-0 z-[60] flex items-center gap-2 border-b bg-background px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:gap-4 lg:px-6 lg:pt-3">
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
                className="h-11 w-full rounded-full border bg-surface pl-10 pr-4 text-base outline-none focus:border-accent"
              />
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

          {/* Desktop search */}
          <form onSubmit={handleSearch} className="relative hidden w-full max-w-md lg:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              aria-label="Search spots in Lagos"
              placeholder="Search spots in Lagos"
              value={searchQuery}
              onChange={handleSearchChange}
              onKeyDown={handleKeyDown}
              className="h-10 w-full rounded-full border bg-surface pl-10 pr-4 text-sm outline-none focus:border-accent"
            />
          </form>
          <div className={`items-center gap-2 lg:ml-auto lg:flex lg:gap-3 ${searchOpen ? 'hidden' : 'ml-auto flex'}`}>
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground lg:h-9 lg:w-9"
                  title={`@${handle}`}
                >
                  {initials}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{displayName}</span>
                  <span className="text-xs font-normal text-muted">
                    @{handle}
                  </span>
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
          </div>
        </header>
        <main
          className={
            pathname === '/explore'
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-3 lg:px-6 lg:pb-4 lg:pt-4'
              : 'flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 lg:px-6 lg:pb-8 lg:pt-8'
          }
        >
          {children}
        </main>
        <MobileTabBar />
      </div>
    </div>
  );
}