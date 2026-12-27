'use client';

import { openCookieSettings } from '@/lib/consent';

/** A footer or settings button that reopens the cookie choices. */
export default function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      Cookie settings
    </button>
  );
}
