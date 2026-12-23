'use client';

import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import MarketingNav from '@/components/MarketingNav';
import { Button } from '@/components/ui/button';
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

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <MarketingNav />
      <main className="flex flex-1 items-center justify-center px-6 py-16 animate-fade-in-up">
        <div className="w-full max-w-sm animate-stagger-fade-in">
          <div className="rounded-[12px] border bg-surface p-8 card-hover hover-lift-sm stagger-1 animate-fade-in-up">
            {sent ? (
              <>
                <h1 className="text-2xl font-bold font-display">Check your email</h1>
                <p className="mt-2 text-sm text-muted">
                  If there is a Sesh account for <strong>{email.trim()}</strong>, a
                  link to set a new password is on its way. It expires in an hour.
                </p>
                <p className="mt-4 text-sm text-muted">
                  Nothing after a few minutes? Look in spam, and check the address
                  above is the one you signed up with.
                </p>
                <div className="mt-6 flex flex-col gap-2">
                  <Button
                    variant="outline"
                    className="w-full rounded-full press-scale"
                    onClick={() => setSent(false)}
                  >
                    Use a different email
                  </Button>
                  <Link href="/login">
                    <Button variant="ghost" className="w-full rounded-full press-scale">
                      Back to log in
                    </Button>
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold font-display stagger-2 animate-fade-in-up">
                  Forgot your password?
                </h1>
                <p className="mt-1 text-sm text-muted stagger-3 animate-fade-in-up">
                  Give us your email and we will send a link to set a new one.
                </p>

                <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
                  {error && (
                    <div className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-4 py-3 text-sm text-foreground animate-fade-in-down">
                      {error}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="email" className="text-sm font-medium">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@lagos.ng"
                      autoComplete="email"
                      className="min-h-[44px] rounded-[12px] border bg-background px-3 text-sm outline-none transition-all duration-fast focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <Button
                    type="submit"
                    className="mt-2 w-full rounded-full press-scale hover-lift"
                    disabled={submitting}
                  >
                    {submitting ? 'Sending…' : 'Send reset link'}
                  </Button>
                </form>

                <p className="mt-6 text-center text-sm text-muted">
                  Remembered it?{' '}
                  <Link
                    href="/login"
                    className="font-medium text-accent hover:underline transition-colors duration-fast"
                  >
                    Log in
                  </Link>
                </p>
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
