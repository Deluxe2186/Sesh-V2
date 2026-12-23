'use client';

import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ACCOUNT_LINKS, MAIN_LINKS, isActiveLink } from '@/lib/nav';
import { cn } from '@/lib/utils';

const TABS = [...MAIN_LINKS, ...ACCOUNT_LINKS];

/** Bottom tabs on phones and tablets. Desktop has the same links in the top bar. */
export default function MobileTabBar() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const activeIndex = TABS.findIndex((tab) => isActiveLink(tab.href, pathname));

  return createPortal(
    <nav
      aria-label="Main"
      className="nav-rise-in fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[40] mx-auto max-w-md rounded-full border bg-surface p-1.5 shadow-xl lg:hidden"
    >
      <ul className="relative flex items-stretch justify-around">
        {/* Slides to the current page. */}
        {activeIndex >= 0 && (
          <li
            aria-hidden="true"
            className="nav-indicator pointer-events-none absolute inset-y-0 left-0 rounded-full bg-foreground"
            style={{ width: `${100 / TABS.length}%`, transform: `translateX(${activeIndex * 100}%)` }}
          />
        )}
        {TABS.map((tab) => {
          const active = isActiveLink(tab.href, pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                data-tour={tab.tour}
                className={cn(
                  'relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors',
                  active ? 'text-background' : 'text-muted'
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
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
