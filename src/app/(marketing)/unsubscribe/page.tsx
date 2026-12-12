'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import MarketingNav from '@/components/MarketingNav';
import { Button } from '@/components/ui/button';

// Reached from "Turn off session reminders" in a reminder email. It asks for
// a tap instead of unsubscribing on load, because mail scanners open links.
function Unsubscribe() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');

  async function confirm() {
    setState('working');
    try {
      const res = await fetch('/api/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      setState(res.ok ? 'done' : 'error');
    } catch {
      setState('error');
    }
  }

  return (
    <div className="rounded-[12px] border bg-surface p-8">
      {state === 'done' ? (
        <>
          <h1 className="text-2xl font-bold font-display">Reminders off</h1>
          <p className="mt-2 text-sm text-muted">
            You won&apos;t get session reminder emails any more. You can turn them back on
            in Settings, under Notifications.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold font-display">Turn off session reminders?</h1>
          <p className="mt-2 text-sm text-muted">
            You&apos;ll stop getting emails before sessions you planned or said you&apos;re in for.
          </p>
          {state === 'error' && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              That link didn&apos;t work. Turn reminders off in Settings instead.
            </p>
          )}
          <Button
            className="mt-6 w-full rounded-full press-scale"
            onClick={confirm}
            disabled={!token || state === 'working'}
          >
            {state === 'working' ? 'Turning off...' : 'Turn off reminders'}
          </Button>
        </>
      )}
      <Link href="/settings" className="mt-4 block text-center text-sm text-muted hover:text-foreground">
        Go to settings
      </Link>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <MarketingNav />
      <main className="flex flex-1 items-center justify-center px-6 py-16 animate-fade-in-up">
        <div className="w-full max-w-sm">
          <Suspense fallback={null}>
            <Unsubscribe />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
