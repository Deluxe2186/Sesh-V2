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

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }> };

function SidebarLink({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      prefetch={false}
      className="group flex items-center gap-3 rounded-full text-sm font-medium"
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
    >
      {/* Circular icon container: orange when the page is active */}
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
          active
            ? 'bg-accent text-accent-foreground'
            : 'text-muted group-hover:bg-background group-hover:text-foreground'
        )}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span
        className={cn(
          'whitespace-nowrap transition-colors duration-200',
          active ? 'text-foreground' : 'text-muted group-hover:text-foreground',
          collapsed && 'hidden'
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}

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

  // The main tab pages swap the sidebar and edge-to-edge bars for floating pills.
  const floatingNav = NAV_ITEMS.concat(SETTINGS_ITEM).some((item) => pathname.startsWith(item.href));
  // On Explore and Heatmap the map fills the screen and everything else floats over it.
  const fullMap = pathname === '/explore' || pathname === '/heatmap';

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
      {!floatingNav && (
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 hidden flex-col border-r bg-surface px-4 py-4 transition-all duration-300 ease-in-out lg:flex',
          sidebarCollapsed ? 'w-[72px]' : 'w-[240px]'
        )}
      >
        {/*
          Header. The toggle button is pinned to the same spot in both states, so
          the same click opens and closes the sidebar.
          - Expanded:  [toggle] sesh.
          - Collapsed: sesh. sits above the toggle
        */}
        <div className="relative mb-4 h-[68px] shrink-0">
          <Link
            href="/"
            className={cn(
              'group absolute flex items-center whitespace-nowrap font-display font-bold leading-none transition-all duration-300',
              sidebarCollapsed
                ? 'left-1/2 top-0 -translate-x-1/2 text-base'
                : 'left-[52px] top-[28px] h-10 text-2xl'
            )}
            aria-label="Sesh home"
          >
            <span className="text-foreground transition-colors duration-200 group-hover:text-accent">sesh</span>
            <span className="text-accent">.</span>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute left-0 top-[28px] z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface shadow-lg transition-colors duration-300 hover:bg-surface-elevated"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
          >
            {sidebarCollapsed ? (
              <Menu className="h-5 w-5 text-muted" />
            ) : (
              <X className="h-5 w-5 text-muted" />
            )}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-1 flex-col" role="navigation" aria-label="Main navigation">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                active={pathname.startsWith(item.href)}
                collapsed={sidebarCollapsed}
              />
            ))}
          </div>

          {/* Settings pinned to the bottom of the sidebar */}
          <div className="mt-auto border-t border-border pt-3">
            <SidebarLink
              item={SETTINGS_ITEM}
              active={pathname.startsWith(SETTINGS_ITEM.href)}
              collapsed={sidebarCollapsed}
            />
          </div>
        </nav>
      </aside>
      )}

      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col transition-all duration-300',
          !floatingNav && (sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-[240px]'),
          fullMap ? 'relative h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
        )}
      >
        <header
          className={cn(
            'z-[60] flex shrink-0 items-center gap-2 lg:gap-4',
            fullMap ? 'absolute inset-x-0' : 'sticky',
            floatingNav
              ? cn(
                  'nav-drop-in mx-3 rounded-full border bg-surface/90 py-2 pl-5 pr-2 shadow-lg backdrop-blur-md lg:pointer-events-none lg:mx-6 lg:justify-end lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none',
                  fullMap
                    ? 'top-[calc(0.75rem+env(safe-area-inset-top))] lg:top-4'
                    : 'top-[calc(0.75rem+env(safe-area-inset-top))] mt-[calc(0.75rem+env(safe-area-inset-top))] lg:top-4 lg:mt-4'
                )
              : 'top-0 border-b bg-background px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:px-6 lg:pt-3'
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

          {/* Desktop: floating nav gets a small centered pill (logo + search); the sidebar layout keeps the plain search */}
          {floatingNav ? (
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
                  className="h-9 w-full rounded-full border bg-surface pl-10 pr-4 text-sm outline-none focus:border-accent"
                />
              </form>
            </div>
          ) : (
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
          )}
          <div
            className={cn(
              'items-center gap-2 lg:ml-auto lg:flex lg:gap-3',
              searchOpen ? 'hidden' : 'ml-auto flex',
              floatingNav &&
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
            fullMap
              ? 'absolute inset-0 flex flex-col overflow-hidden'
              : cn(
                  'flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 lg:px-6 lg:pt-8',
                  floatingNav ? 'lg:pb-28' : 'lg:pb-8'
                )
          }
        >
          {children}
        </main>
        <MobileTabBar floating={floatingNav} />
      </div>
    </div>
  );
}