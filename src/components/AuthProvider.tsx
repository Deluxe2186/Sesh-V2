'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { signUp as authSignUp, logIn as authLogIn, logOut as authLogOut, getUser, updateProfile as authUpdateProfile } from '@/lib/auth';
import type { SeshUser, SignUpInput, Stance, Level } from '@/lib/auth';

interface AuthContextValue {
  user: SeshUser | null;
  ready: boolean;
  signUp: (input: SignUpInput) => Promise<SeshUser | null>;
  logIn: (email: string, password: string) => Promise<SeshUser>;
  logOut: () => Promise<void>;
  updateProfile: (updates: { stance?: Stance; level?: Level; name?: string; preferred_obstacles?: string[]; share_location?: boolean }) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SeshUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    getUser().then((u) => {
      if (active) {
        setUser(u);
        setReady(true);
      }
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
    await authLogOut();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (updates: { stance?: Stance; level?: Level; name?: string; preferred_obstacles?: string[]; share_location?: boolean }) => {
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