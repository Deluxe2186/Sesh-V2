'use client';

import { Compass, Flame, Plus, Settings, User } from 'lucide-react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/explore', label: 'Explore', icon: Compass },
  { href: '/heatmap', label: 'Heatmap', icon: Flame },
  { href: '/add-spot', label: 'Add', icon: Plus },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings },
];

// With `floating`, the bar becomes a centred pill shown on every screen size.
// Otherwise it is the edge-to-edge bottom bar used on small screens only.
export default function MobileTabBar({ floating = false }: { floating?: boolean }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const isActive = (href: string) =>
    pathname.startsWith(href) || (href === '/explore' && pathname.startsWith('/spot'));
  const activeIndex = TABS.findIndex((tab) => isActive(tab.href));

  return createPortal(
    <nav
      aria-label="Main"
      className={cn(
        'fixed z-[70]',
        floating
          ? 'nav-rise-in inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] mx-auto max-w-md rounded-full border bg-surface/90 p-1.5 shadow-xl backdrop-blur-md lg:bottom-4'
          : 'inset-x-0 bottom-0 border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden'
      )}
    >
      <ul className="relative mx-auto flex max-w-xl items-stretch justify-around">
        {/* Orange highlight that slides to the current page. */}
        {floating && activeIndex >= 0 && (
          <li
            aria-hidden="true"
            className="nav-indicator pointer-events-none absolute inset-y-0 left-0 rounded-full bg-accent"
            style={{ width: `${100 / TABS.length}%`, transform: `translateX(${activeIndex * 100}%)` }}
          />
        )}
        {TABS.map((tab) => {
          // Spot pages belong to Explore
          const active = isActive(tab.href);
          const Icon = tab.icon;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                prefetch={false}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
                  floating ? 'min-h-[52px] rounded-full transition-colors' : 'min-h-[56px]',
                  active ? 'text-accent' : 'text-muted',
                  floating && (active ? 'text-accent-foreground' : 'hover:text-foreground')
                )}
              >
                {active && !floating && (
                  <span
                    aria-hidden="true"
                    className="tab-marker absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                  />
                )}
                <Icon
                  className={cn(
                    'h-5 w-5 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-90',
                    floating && active && 'nav-pop'
                  )}
                />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>,
    document.body
  );
}
