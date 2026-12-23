'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { TERMS_FLAG } from '@/lib/terms';
import { safeRedirect } from '@/lib/safe-redirect';

export default function AuthCallback() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get('code');
    const next = safeRedirect(searchParams.get('next'));

    // Google and Supabase hand failures back on the query string rather than
    // as a code, so pass the real reason on instead of a generic message.
    const oauthError =
      searchParams.get('error_description') || searchParams.get('error');
    if (oauthError) {
      router.push(`/login?error=${encodeURIComponent(oauthError)}`);
      return;
    }

    if (code) {
      const supabase = createClient();
      supabase.auth.exchangeCodeForSession(code).then(async ({ error }) => {
        if (error) {
          router.push(`/login?error=${encodeURIComponent(error.message)}`);
          return;
        }

        // Carry over the Terms acceptance recorded before a Google sign-in.
        let acceptedAt: string | null = null;
        try {
          acceptedAt = localStorage.getItem(TERMS_FLAG);
        } catch {}
        if (acceptedAt) {
          const { data } = await supabase.auth.getUser();
          if (data.user && !data.user.user_metadata?.termsAcceptedAt) {
            await supabase.auth.updateUser({ data: { termsAcceptedAt: acceptedAt } });
          }
          try {
            localStorage.removeItem(TERMS_FLAG);
          } catch {}
        }
        router.push(next);
        router.refresh();
      });
    } else {
      router.push(
        `/login?error=${encodeURIComponent('That sign-in link was missing its code. Try again.')}`
      );
    }
  }, [router, searchParams]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-6">
      <div className="animate-pulse text-center text-muted">
        <div className="h-8 w-8 mx-auto mb-4 border-4 border-foreground border-t-transparent rounded-full animate-spin" />
        <p>Verifying your account…</p>
      </div>
    </div>
  );
}