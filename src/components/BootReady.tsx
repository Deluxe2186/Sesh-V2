'use client';

import { useEffect } from 'react';

/** Tells the boot script in the root layout that the app has started. */
export default function BootReady() {
  useEffect(() => {
    window.__seshStarted?.();
  }, []);

  return null;
}
