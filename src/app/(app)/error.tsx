'use client';

import Link from 'next/link';
import MessagePage from '@/components/MessagePage';
import { Button } from '@/components/ui/button';

// Keeps the top bar and tab bar on screen when a single page breaks.
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <MessagePage
      inApp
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
