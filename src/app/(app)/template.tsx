'use client';

import { usePathname } from 'next/navigation';

// A template re-mounts on every navigation, so the page eases in each time.
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Explore needs the full-height flex chain, otherwise its spot list grows past
  // the screen and cannot scroll.
  const fill = pathname === '/explore' || pathname === '/heatmap';
  return <div className={fill ? 'page-in flex min-h-0 flex-1 flex-col' : 'page-in'}>{children}</div>;
}
