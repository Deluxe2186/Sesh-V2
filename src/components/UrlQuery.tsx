'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

function Reader({ onChange }: { onChange: (q: string) => void }) {
  const q = useSearchParams().get('q') ?? '';
  useEffect(() => {
    onChange(q);
  }, [q, onChange]);
  return null;
}

/**
 * Reports the ?q= search in the address bar.
 *
 * Calling useSearchParams() directly in a page's main component makes Next
 * skip server rendering for the whole page, so it arrived as a blank screen
 * until all the JavaScript had loaded. Kept in its own Suspense boundary,
 * only this empty component waits.
 */
export default function UrlQuery({ onChange }: { onChange: (q: string) => void }) {
  return (
    <Suspense fallback={null}>
      <Reader onChange={onChange} />
    </Suspense>
  );
}
