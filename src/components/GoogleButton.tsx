'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * Sends the user to Google and back through /auth/callback.
 * Needs the Google provider enabled in the Supabase dashboard.
 */
export default function GoogleButton({
  next = '/explore',
  disabled = false,
  disabledHint,
  onBeforeSignIn,
}: {
  next?: string;
  disabled?: boolean;
  disabledHint?: string;
  onBeforeSignIn?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signInWithGoogle() {
    if (disabled) return;
    onBeforeSignIn?.();
    setBusy(true);
    setError('');
    const supabase = createClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo:
          window.location.origin + '/auth/callback?next=' + encodeURIComponent(next),
      },
    });
    if (oauthError) {
      setError(oauthError.message);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={disabled || busy}
        aria-describedby={disabled && disabledHint ? 'google-hint' : undefined}
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-foreground/25 text-base font-semibold transition-colors hover:border-foreground/60 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2.5 24 .5 14.6.5 6.5 5.9 2.6 13.8l7.8 6.1C12.3 13.9 17.6 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.1 24.6c0-1.6-.1-2.8-.4-4.1H24v8h12.6c-.3 2.1-1.6 5.2-4.7 7.3l7.6 5.9c4.5-4.2 6.6-10.2 6.6-17.1z"
          />
          <path
            fill="#FBBC05"
            d="M10.4 28.1A14.6 14.6 0 019.6 24c0-1.4.3-2.8.7-4.1l-7.8-6.1A24 24 0 00.5 24c0 3.9.9 7.5 2.1 10.7l7.8-6.6z"
          />
          <path
            fill="#34A853"
            d="M24 47.5c6.2 0 11.4-2 15.5-5.8l-7.6-5.9c-2 1.4-4.7 2.4-7.9 2.4-6.4 0-11.7-4.4-13.6-10.4l-7.8 6.6C6.5 42.1 14.6 47.5 24 47.5z"
          />
        </svg>
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      {disabled && disabledHint && (
        <p id="google-hint" className="text-sm text-muted">
          {disabledHint}
        </p>
      )}
      {error && <p role="alert" className="text-sm font-medium text-warning">{error}</p>}
    </div>
  );
}
