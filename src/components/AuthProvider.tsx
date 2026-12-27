'use client';

import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { forgetThisDevice } from '@/lib/push';
import { signUp as authSignUp, logIn as authLogIn, logOut as authLogOut, getUser, updateProfile as authUpdateProfile } from '@/lib/auth';
import type { SeshUser, SignUpInput } from '@/lib/auth';

// Reuse the exact update type from auth.ts so the two can never drift apart.
type ProfileUpdates = Parameters<typeof authUpdateProfile>[0];

interface AuthContextValue {
  user: SeshUser | null;
  ready: boolean;
  signUp: (input: SignUpInput) => Promise<SeshUser | null>;
  logIn: (email: string, password: string) => Promise<SeshUser>;
  logOut: () => Promise<void>;
  updateProfile: (updates: ProfileUpdates) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SeshUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    // A failed check means browsing as a guest, not waiting forever.
    getUser().catch(() => null).then((u) => {
      if (!active) return;
      // Not urgent, so it never forces React to drop server HTML it is still
      // hydrating (see SettingsProvider).
      startTransition(() => {
        setUser(u);
        setReady(true);
      });
    });

    return () => {
      active = false;
    };
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => {
    const u = await authSignUp(input);
    setUser(u);
    return u;
  }, []);

  const logIn = useCallback(async (email: string, password: string) => {
    const u = await authLogIn(email, password);
    setUser(u);
    return u;
  }, []);

  const logOut = useCallback(async () => {
    // While still signed in, so the database lets us remove it.
    await forgetThisDevice();
    await authLogOut();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (updates: ProfileUpdates) => {
    const result = await authUpdateProfile(updates);
    if (result.success && user) {
      // Update local state to reflect the changes immediately
      setUser(prev => prev ? { ...prev, ...updates } : null);
    }
    return result;
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, ready, signUp, logIn, logOut, updateProfile }),
    [user, ready, signUp, logIn, logOut, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}