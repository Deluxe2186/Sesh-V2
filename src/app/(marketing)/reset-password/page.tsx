'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import AuthShell, { FormNotice } from '@/components/AuthShell';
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

  if (hasSession === null) {
    return <AuthShell title="Checking your link…" />;
  }

  if (!hasSession) {
    return (
      <AuthShell
        title="That link has expired"
        intro="Reset links last an hour and work once. Ask for a fresh one and open it in the same browser."
      >
        <Button size="lg" asChild>
          <Link href="/forgot-password">Send a new link</Link>
        </Button>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell title="Password changed" intro="You are signed in. Taking you to the map…" />
    );
  }

  return (
    <AuthShell title="Set a new password" intro="Pick something you do not use anywhere else.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {error && <FormNotice>{error}</FormNotice>}
        <PasswordField
          id="password"
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
        />
        <PasswordField
          id="confirm"
          label="Confirm new password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
        />
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Saving…' : 'Save new password'}
        </Button>
      </form>
    </AuthShell>
  );
}
