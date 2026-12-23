'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import AuthShell, { FormNotice } from '@/components/AuthShell';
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

  if (state === 'done') {
    return (
      <AuthShell
        title="Reminders off"
        intro="You won't get session reminder emails any more. You can turn them back on in Settings, under Notifications."
      >
        <Button variant="outline" asChild>
          <Link href="/settings">Go to settings</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Turn off session reminders?"
      intro="You'll stop getting emails before sessions you planned or said you're in for."
    >
      {state === 'error' && (
        <div className="mb-5">
          <FormNotice>That link didn&apos;t work. Turn reminders off in Settings instead.</FormNotice>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={confirm} disabled={!token || state === 'working'}>
          {state === 'working' ? 'Turning off…' : 'Turn off reminders'}
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/settings">Go to settings</Link>
        </Button>
      </div>
    </AuthShell>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={null}>
      <Unsubscribe />
    </Suspense>
  );
}
