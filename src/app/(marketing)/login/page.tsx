'use client';

import { safeRedirect } from '@/lib/safe-redirect';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import GoogleButton from '@/components/GoogleButton';
import AuthShell, { FormNotice, OrDivider } from '@/components/AuthShell';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/TextField';
import { PasswordField } from '@/components/ui/PasswordField';
import { useAuth } from '@/components/AuthProvider';

interface Errors {
  email?: string;
  password?: string;
  form?: string;
}

export default function LoginPage() {
  const { logIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const searchParams = useSearchParams();

  // A failed Google sign-in comes back here with the reason on the URL.
  const incomingError = searchParams.get('error');
  useEffect(() => {
    if (incomingError) {
      setErrors((current) => ({ ...current, form: incomingError }));
    }
  }, [incomingError]);

  function validate(): boolean {
    const next: Errors = {};
    if (!email.trim()) {
      next.email = 'Enter your email.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!password) {
      next.password = 'Enter your password.';
    } else if (password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const user = await logIn(email, password);
      // Send people back where they came from (e.g. the spot they tried to join).
      // Only same-site paths are allowed.
      const wanted = new URLSearchParams(window.location.search).get('redirect');
      // A full page load, not router.push: Next keeps pages it prefetched while
      // logged out, and /add-spot was saved as a redirect to /login, so the
      // app sent people straight back here. A fresh load forgets all of that.
      window.location.assign(safeRedirect(wanted));
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not log in.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title="Welcome back" intro="Log in to join sessions, follow spots and plan with your crew.">
            <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
              {errors.form && (
                <FormNotice>
                  {errors.form}
                </FormNotice>
              )}

              <TextField
                id="email"
                label="Email"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="you@lagos.ng"
                error={errors.email}
                autoComplete="email"
              />
              <PasswordField
                id="password"
                label="Password"
                value={password}
                onChange={setPassword}
                placeholder="••••••••"
                error={errors.password}
                autoComplete="current-password"
              />

              <Link
                href="/forgot-password"
                className="-my-2 flex min-h-[44px] items-center self-start text-[15px] font-medium text-muted underline-offset-4 hover:text-foreground hover:underline"
              >
                Forgot your password?
              </Link>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? 'Logging in…' : 'Log in'}
              </Button>
            </form>

      <OrDivider />
      <GoogleButton next="/explore" />

      <p className="mt-8 text-[15px] text-muted">
        New to Sesh?{' '}
        <Link href="/signup" className="font-semibold text-foreground underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
