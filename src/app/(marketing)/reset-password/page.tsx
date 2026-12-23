'use client';

import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import MarketingNav from '@/components/MarketingNav';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/PasswordField';
import { createClient } from '@/lib/supabase/client';
import { updatePassword } from '@/lib/auth';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // Supabase sends the browser here with a one-time code. Exchange it for a
  // session, then ask for the new password. Doing the exchange here rather
  // than in a shared callback keeps the link pointed at this page, so there
  // is no next param for Supabase to drop.
  const searchParams = useSearchParams();
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    const code = searchParams.get('code');

    async function establish() {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!cancelled && error) {
          setHasSession(false);
          return;
        }
      }
      // An error-carrying link (expired, already used) arrives with no code.
      const { data } = await supabase.auth.getSession();
      if (!cancelled) setHasSession(Boolean(data.session));
    }

    void establish();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (password.length < 6) {
      setError('Use at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Those two passwords do not match.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => router.push('/explore'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set that password.');
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <MarketingNav />
      <main className="flex flex-1 items-center justify-center px-6 py-16 animate-fade-in-up">
        <div className="w-full max-w-sm animate-stagger-fade-in">
          <div className="rounded-[12px] border bg-surface p-8 card-hover hover-lift-sm">
            {hasSession === null ? (
              <p className="text-sm text-muted">Checking your link…</p>
            ) : hasSession === false ? (
              <>
                <h1 className="text-2xl font-bold font-display">That link has expired</h1>
                <p className="mt-2 text-sm text-muted">
                  Reset links last an hour and work once. Ask for a fresh one and
                  open it in the same browser.
                </p>
                <Link href="/forgot-password" className="mt-6 block">
                  <Button className="w-full rounded-full press-scale">
                    Send a new link
                  </Button>
                </Link>
              </>
            ) : done ? (
              <>
                <h1 className="text-2xl font-bold font-display">Password changed</h1>
                <p className="mt-2 text-sm text-muted">
                  You are signed in. Taking you to the map…
                </p>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold font-display">Set a new password</h1>
                <p className="mt-1 text-sm text-muted">
                  Pick something you do not use anywhere else.
                </p>

                <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
                  {error && (
                    <div className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-4 py-3 text-sm text-foreground animate-fade-in-down">
                      {error}
                    </div>
                  )}

                  <PasswordField
                    id="password"
                    label="New password"
                    value={password}
                    onChange={setPassword}
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                  <PasswordField
                    id="confirm"
                    label="Confirm new password"
                    value={confirm}
                    onChange={setConfirm}
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />

                  <Button
                    type="submit"
                    className="mt-2 w-full rounded-full press-scale hover-lift"
                    disabled={submitting}
                  >
                    {submitting ? 'Saving…' : 'Save new password'}
                  </Button>
                </form>
              </>
            )}
          </div>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted">
            <MapPin className="h-3 w-3" />
            Lagos, Nigeria
          </p>
        </div>
      </main>
    </div>
  );
}
