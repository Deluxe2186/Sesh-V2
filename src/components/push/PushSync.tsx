'use client';

import { useEffect } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { enablePush, pushPermission, pushSupport } from '@/lib/push';

/**
 * Browsers sometimes replace a push subscription. When someone has already
 * allowed notifications, quietly re-save this device's current one after
 * sign-in. Never prompts: it only runs when permission is already granted.
 */
export default function PushSync() {
  const { user, ready } = useAuth();

  useEffect(() => {
    if (!ready || !user) return;
    if (process.env.NODE_ENV !== 'production') return;
    if (pushSupport() !== 'supported' || pushPermission() !== 'granted') return;
    const t = window.setTimeout(() => {
      enablePush().catch(() => undefined);
    }, 4000);
    return () => window.clearTimeout(t);
  }, [ready, user]);

  return null;
}
