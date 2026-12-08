'use client';

import { Compass, Flame, Plus, Settings, User } from 'lucide-react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/explore', label: 'Explore', icon: Compass, tour: 'tab-explore' },
  { href: '/heatmap', label: 'Heatmap', icon: Flame, tour: 'tab-heatmap' },
  { href: '/add-spot', label: 'Add', icon: Plus, tour: 'tab-add' },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings },
];

// A centred floating pill, shown on every screen size.
export default function MobileTabBar() {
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
      className="nav-rise-in fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[70] mx-auto max-w-md rounded-full border bg-surface/90 p-1.5 shadow-xl backdrop-blur-md lg:bottom-4"
    >
      <ul className="relative mx-auto flex max-w-xl items-stretch justify-around">
        {/* Orange highlight that slides to the current page. */}
        {activeIndex >= 0 && (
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
                data-tour={'tour' in tab ? tab.tour : undefined}
                className={cn(
                  'group relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors',
                  active ? 'text-accent-foreground' : 'text-muted hover:text-foreground'
                )}
              >
                <Icon
                  className={cn(
                    'h-5 w-5 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-90',
                    active && 'nav-pop'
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
