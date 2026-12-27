'use client';

import { useEffect, useState } from 'react';

const SLOW_MS = 15000;

/** Stands in for a map while its code downloads, with a way out if that stalls. */
export function MapLoading({
  label = 'Loading map…',
  inForm = false,
}: {
  label?: string;
  /** Warns that reloading loses what was typed. */
  inForm?: boolean;
}) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-[12px] border bg-surface px-6 text-center text-sm text-muted"
    >
      <span>
        {slow ? 'This is taking a while. Your connection may be slow.' : label}
        {slow && inForm && ' If you reload, anything you have not saved will be lost.'}
      </span>
      {slow && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[44px] rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground"
        >
          Reload
        </button>
      )}
    </div>
  );
}

/**
 * Takes the place of a map inside a form when its code will not download. The
 * form stays as it was, and reloading is left to the person filling it in.
 */
export function MapFailed() {
  return (
    <div
      role="status"
      className="flex h-full min-h-[200px] w-full flex-col items-center justify-center gap-3 rounded-[12px] border bg-surface px-6 text-center text-sm text-muted"
    >
      <span>
        The map couldn&apos;t load. Check your connection, then reload. Anything you have not saved
        will be lost.
      </span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="min-h-[44px] rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground"
      >
        Reload
      </button>
    </div>
  );
}

/** Shown over the map when no map pictures arrive. The pins still work. */
export function MapTilesNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="status"
      className="absolute left-3 right-20 top-24 z-[1000] flex items-center justify-between gap-3 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 rounded-[20px] border bg-surface py-2 pl-4 pr-2 text-sm text-foreground shadow-lg"
    >
      <span>Map pictures aren&apos;t loading.</span>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[44px] shrink-0 rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground"
      >
        Try again
      </button>
    </div>
  );
}
