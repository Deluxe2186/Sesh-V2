'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { saveForOffline } from '@/lib/saveForOffline';

// Registers the offline service worker. Skipped in development so it never
// serves stale files while building.
export default function ServiceWorkerRegister() {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Not critical: the app works without it.
    });
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    return saveForOffline(pathname);
  }, [pathname]);

  return null;
}
