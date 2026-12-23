'use client';

import Link from 'next/link';
import { useState } from 'react';
import AuthShell from '@/components/AuthShell';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/TextField';
import { sendPasswordReset } from '@/lib/auth';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setError('Enter the email you signed up with.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await sendPasswordReset(trimmed);
      setSent(true);
    } catch {
      // Never say whether the address exists. Someone guessing emails should
      // learn nothing from the difference.
      setSent(true);
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <AuthShell
        title="Check your email"
        intro={
          <>
            If there is a Sesh account for{' '}
            <strong className="break-all text-foreground">{email.trim()}</strong>, a link to set a
            new password is on its way. It expires in an hour.
          </>
        }
      >
        <p className="text-[15px] text-muted">
          Nothing after a few minutes? Look in spam, and check the address above is the one you
          signed up with.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={() => setSent(false)}>Use a different email</Button>
          <Button variant="ghost" asChild>
            <Link href="/login">Back to log in</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Forgot your password?"
      intro="Give us your email and we will send a link to set a new one."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <TextField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@lagos.ng"
          autoComplete="email"
          error={error ?? undefined}
        />
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
      <p className="mt-8 text-[15px] text-muted">
        Remembered it?{' '}
        <Link href="/login" className="font-semibold text-foreground underline underline-offset-4">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
