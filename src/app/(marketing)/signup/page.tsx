'use client';

import Link from 'next/link';
import { useState } from 'react';
import AuthShell, { FormNotice, OrDivider } from '@/components/AuthShell';
import DobField from '@/components/DobField';
import GoogleButton from '@/components/GoogleButton';
import { TERMS_FLAG } from '@/lib/terms';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { TextField } from '@/components/ui/TextField';
import { PasswordField } from '@/components/ui/PasswordField';
import { useAuth } from '@/components/AuthProvider';
import { MIN_AGE, ageFrom, blockAge, isAgeBlocked } from '@/lib/age';

interface Errors {
  name?: string;
  handle?: string;
  email?: string;
  password?: string;
  dob?: string;
  accepted?: string;
  form?: string;
}

export default function SignupPage() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState('');
  const [shareLocation, setShareLocation] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  function validate(): boolean {
    const next: Errors = {};
    if (!name.trim()) next.name = 'Enter your name.';
    if (!handle.trim()) {
      next.handle = 'Pick a username.';
    } else if (!/^[a-zA-Z0-9_]+$/.test(handle.replace(/^@/, '').trim())) {
      next.handle = 'Use letters, numbers and underscores only.';
    } else if (!/^.{3,30}$/.test(handle.replace(/^@/, '').trim())) {
      next.handle = 'Use 3 to 30 characters.';
    }
    if (!email.trim()) {
      next.email = 'Enter your email.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!password) {
      next.password = 'Create a password.';
    } else if (password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }
    const age = ageFrom(dob);
    if (Number.isNaN(age)) {
      next.dob = 'Enter a real date, with a 4-digit year.';
    } else if (age < MIN_AGE) {
      blockAge();
      next.dob = `You must be ${MIN_AGE} or older to join this test of Sesh.`;
    } else if (isAgeBlocked()) {
      next.dob = 'An under-18 date was entered on this browser. Try again in 24 hours.';
    }
    if (!accepted) next.accepted = 'Please accept the Terms and Privacy Policy.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const user = await signUp({
        name,
        handle,
        email,
        password,
        shareLocation,
        termsAcceptedAt: new Date().toISOString(),
      });
      if (user) {
        // A full page load, so nothing fetched while logged out is reused
        // (see the login page).
        window.location.assign('/onboarding');
      } else {
        // Email confirmation needed - show success message but don't redirect
        setErrors({ form: 'Account created! Please check your email and confirm your address before signing in.' });
      }
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not create your account.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title="Join Sesh" intro="Find the session. Or start one.">
            <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
              {errors.form && (
                <FormNotice>
                  {errors.form}
                </FormNotice>
              )}

              <TextField
                id="name"
                label="Name"
                type="text"
                value={name}
                onChange={setName}
                placeholder="Your name"
                error={errors.name}
                autoComplete="name"
              />
              <TextField
                id="handle"
                label="Username"
                type="text"
                value={handle}
                onChange={setHandle}
                placeholder="@yourhandle"
                error={errors.handle}
                autoComplete="username"
              />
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
                autoComplete="new-password"
              />

              {/* Checked in the browser only; the date of birth is not saved. */}
              <DobField
                error={errors.dob}
                onChange={(v) => {
                  setDob(v);
                  setErrors((prev) => ({ ...prev, dob: undefined }));
                }}
              />

              <label
                htmlFor="share-location"
                className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1"
              >
                <Checkbox
                  id="share-location"
                  checked={shareLocation}
                  onCheckedChange={(v) => setShareLocation(v === true)}
                  className="mt-0.5"
                />
                <span className="text-[15px] leading-normal">
                  Share my location while I skate. Ghost mode switches it off any time.
                </span>
              </label>

              <label
                htmlFor="accept-terms"
                className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1"
              >
                <Checkbox
                  id="accept-terms"
                  checked={accepted}
                  onCheckedChange={(v) => {
                    setAccepted(v === true);
                    setErrors((prev) => ({ ...prev, accepted: undefined }));
                  }}
                  className="mt-0.5"
                />
                <span className="text-[15px] leading-normal">
                  I am 18 or older and I accept the{' '}
                  <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                    Terms of Use
                  </Link>{' '}
                  and{' '}
                  <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {errors.accepted && (
                <p className="-mt-3 text-sm font-medium text-warning">{errors.accepted}</p>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? 'Creating account…' : 'Create account'}
              </Button>
            </form>

      <OrDivider />
            <GoogleButton
              next="/onboarding"
              disabled={!accepted || !dob}
              disabledHint="Enter your date of birth and accept the Terms first."
              onBeforeSignIn={() => {
                try {
                  localStorage.setItem(TERMS_FLAG, new Date().toISOString());
                } catch {}
              }}
            />

      <p className="mt-8 text-[15px] text-muted">
        Already skating with us?{' '}
        <Link href="/login" className="font-semibold text-foreground underline underline-offset-4">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
