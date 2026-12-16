'use client';

import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import MarketingNav from '@/components/MarketingNav';
import DobField from '@/components/DobField';
import GoogleButton from '@/components/GoogleButton';
import { TERMS_FLAG } from '@/lib/terms';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
    <div className="flex min-h-[100dvh] flex-col">
      <MarketingNav />
      <main className="flex flex-1 items-center justify-center px-6 py-16 animate-fade-in-up">
        <div className="w-full max-w-sm animate-stagger-fade-in">
          <div className="rounded-[12px] border bg-surface p-8 card-hover hover-lift-sm stagger-1 animate-fade-in-up">
            <h1 className="text-2xl font-bold font-display stagger-2 animate-fade-in-up">Join Sesh</h1>
            <p className="mt-1 text-sm text-muted stagger-3 animate-fade-in-up">
              Find the session. Or start one.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4 animate-stagger-fade-in" noValidate>
              {errors.form && (
                <div className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-4 py-3 text-sm text-foreground animate-fade-in-down stagger-1">
                  {errors.form}
                </div>
              )}

              <Field
                id="name"
                label="Name"
                type="text"
                value={name}
                onChange={setName}
                placeholder="Your name"
                error={errors.name}
                autoComplete="name"
              />
              <Field
                id="handle"
                label="Username"
                type="text"
                value={handle}
                onChange={setHandle}
                placeholder="@yourhandle"
                error={errors.handle}
                autoComplete="username"
              />
              <Field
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
                className="flex cursor-pointer items-start gap-3 rounded-[12px] border bg-background p-3 transition-all duration-fast hover:border-accent/30 stagger-5 animate-fade-in-up"
              >
                <Checkbox
                  id="share-location"
                  checked={shareLocation}
                  onCheckedChange={(v) => setShareLocation(v === true)}
                  className="mt-0.5"
                />
                <span className="text-sm leading-[150%] text-muted">
                  Share my location while I skate (switch it off any time with
                  ghost mode)
                </span>
              </label>

              <label
                htmlFor="accept-terms"
                className="flex cursor-pointer items-start gap-3 rounded-[12px] border bg-background p-3 transition-all duration-fast hover:border-accent/30"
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
                <span className="text-sm leading-[150%] text-muted">
                  I am 18 or older and I accept the{' '}
                  <Link href="/terms" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                    Terms of Use
                  </Link>{' '}
                  and{' '}
                  <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {errors.accepted && (
                <span className="text-xs text-[var(--warning)]">{errors.accepted}</span>
              )}

              <Button
                type="submit"
                className="mt-2 w-full rounded-full press-scale hover-lift stagger-6 animate-fade-in-up"
                disabled={submitting}
              >
                {submitting ? 'Creating account…' : 'Create account'}
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>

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

            <p className="mt-4 text-center text-xs text-muted stagger-7 animate-fade-in-up">
              Your location is never shared unless you choose to.
            </p>
            <p className="mt-4 text-center text-sm text-muted stagger-8 animate-fade-in-up">
              Already skating with us?{' '}
              <Link href="/login" className="font-medium text-accent hover:underline transition-colors duration-fast">
                Log in
              </Link>
            </p>
          </div>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted stagger-9 animate-fade-in-up">
            <MapPin className="h-3 w-3" />
            Lagos, Nigeria
          </p>
        </div>
      </main>
    </div>
  );
}

function Field({
  id,
  label,
  type,
  value,
  onChange,
  placeholder,
  error,
  autoComplete,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5 stagger-1 animate-fade-in-up transition-all duration-fast">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`h-10 rounded-[12px] border bg-background px-3 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all duration-fast ${
          error ? 'border-[var(--warning)] focus:border-[var(--warning)] focus:ring-[var(--warning)]' : ''
        }`}
      />
      {error && <span className="text-xs text-[var(--warning)] animate-fade-in-down">{error}</span>}
    </div>
  );
}