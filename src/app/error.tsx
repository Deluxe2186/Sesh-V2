'use client';

import Link from 'next/link';
import MessagePage from '@/components/MessagePage';
import { Button } from '@/components/ui/button';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <MessagePage
      title="That one didn't land"
      body="Something broke while loading this page. Trying again usually fixes it."
      obstacles={['Ledge', 'Gap', 'Stairs']}
    >
      <Button size="lg" onClick={reset}>
        Try again
      </Button>
      <Button size="lg" variant="outline" asChild>
        <Link href="/explore">Back to the map</Link>
      </Button>
    </MessagePage>
  );
}
