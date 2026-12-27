'use client';

import { createClient } from '@/lib/supabase/client';
import type { Level, Stance } from '@/types';

export type { Level, Stance };

export interface SeshUser {
  id: string;
  name: string;
  handle: string;
  email: string;
  shareLocation: boolean;
  stance?: Stance;
  level?: Level;
  onboardingCompleted?: boolean;
}

export interface SignUpInput {
  name: string;
  handle: string;
  email: string;
  password: string;
  shareLocation: boolean;
  /** When the user ticked the Terms and Privacy box, as an ISO date. */
  termsAcceptedAt?: string;
}

// Singleton Supabase client for client-side use
let supabaseClient: ReturnType<typeof createClient> | null = null;

function getSupabase() {
  if (!supabaseClient) {
    supabaseClient = createClient();
  }
  return supabaseClient;
}

// Clean up legacy localStorage keys on first run
if (typeof window !== 'undefined') {
  // This runs while the app is starting, so an error here (storage blocked or
  // full) would stop every page from loading.
  try {
    const MIGRATION_FLAG = 'sesh-auth-migrated';
    if (!window.localStorage.getItem(MIGRATION_FLAG)) {
      window.localStorage.removeItem('sesh-users');
      window.localStorage.removeItem('sesh-session');
      window.localStorage.setItem(MIGRATION_FLAG, '1');
    }
  } catch {
    // Nothing to clean up that matters.
  }
}

function sanitizeHandle(handle: string): string {
  return handle.replace(/^@/, '').trim().toLowerCase();
}

function mapSupabaseUser(user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> | null }): SeshUser {
  return {
    id: user.id,
    name: (user.user_metadata?.name as string) || '',
    handle: (user.user_metadata?.handle as string) || '',
    email: user.email || '',
    shareLocation: (user.user_metadata?.shareLocation as boolean) ?? false,
    stance: user.user_metadata?.stance as Stance | undefined,
    level: user.user_metadata?.level as Level | undefined,
    onboardingCompleted: (user.user_metadata?.onboardingCompleted as boolean) ?? false,
  };
}

/**
 * The profiles row is the real record; user_metadata is only a cache of it.
 * On an account whose metadata write failed (or predates a column) the cache
 * says onboarding never happened, which sent returning users back through it
 * on every new device. Merge the row over the cache, and treat an account
 * that already has a stance and a level as onboarded whatever the flag says.
 */
async function withProfile(user: SeshUser): Promise<SeshUser> {
  const supabase = getSupabase();
  try {
    const { data } = await supabase
      .from('profiles')
      .select('name, handle, stance, level, onboarding_completed')
      .eq('id', user.id)
      .maybeSingle();

    if (!data) return user;

    const stance = (data.stance as Stance | null) ?? user.stance;
    const level = (data.level as Level | null) ?? user.level;

    return {
      ...user,
      name: (data.name as string) || user.name,
      handle: (data.handle as string) || user.handle,
      stance: stance ?? undefined,
      level: level ?? undefined,
      onboardingCompleted:
        Boolean(data.onboarding_completed) || Boolean(stance && level),
    };
  } catch {
    // Offline or blocked by policy: fall back to what the session carries.
    return user;
  }
}

export async function signUp(input: SignUpInput): Promise<SeshUser | null> {
  const supabase = getSupabase();
  const handle = sanitizeHandle(input.handle);
  const email = input.email.trim().toLowerCase();

  // The database rejects a taken username with a vague error, so check first.
  const { data: taken } = await supabase.from('profiles').select('id').eq('handle', handle).limit(1);
  if (taken?.length) throw new Error('That username is already taken.');

  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        name: input.name.trim(),
        handle,
        shareLocation: input.shareLocation,
        termsAcceptedAt: input.termsAcceptedAt,
        onboardingCompleted: false, // New users need onboarding
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('already registered') || msg.includes('already exists') || msg.includes('duplicate')) {
      if (msg.includes('email')) throw new Error('An account with that email already exists.');
      throw new Error('That username is already taken.');
    }
    throw new Error(error.message);
  }

  if (!data.user) throw new Error('Sign up failed');

  // If email confirmation is required, signUp won't create a session.
  // Check if user has confirmed email - if not, they need to confirm before signing in.
  if (data.user.email_confirmed_at) {
    // Email already confirmed (or confirmation disabled), sign in immediately
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });

    if (signInError) throw new Error(signInError.message);
    if (!signInData.user) throw new Error('Sign in after sign up failed');

    return mapSupabaseUser(signInData.user);
  } else {
    // Email confirmation required - user needs to check their inbox
    // Return null to indicate signup succeeded but needs confirmation
    return null;
  }
}

export async function logIn(email: string, password: string): Promise<SeshUser> {
  const supabase = getSupabase();
  const normalized = email.trim().toLowerCase();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalized,
    password,
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('invalid') || msg.includes('wrong') || msg.includes('not found') || msg.includes('credentials')) {
      throw new Error('Wrong email or password.');
    }
    throw new Error(error.message);
  }

  if (!data.user) throw new Error('Login failed');

  return withProfile(mapSupabaseUser(data.user));
}

/**
 * Sends the reset link. Supabase replies the same way whether or not the
 * address has an account, and so do we: telling a stranger which emails are
 * registered is a gift to anyone guessing.
 *
 * The link goes straight to /reset-password, which exchanges the code
 * itself. Routing it through /auth/callback with ?next= did not survive:
 * Supabase appends its own query string to redirectTo and the next param was
 * lost, so the link just signed people in and dropped them on the map.
 */
export async function sendPasswordReset(email: string): Promise<void> {
  const supabase = getSupabase();
  const redirectTo = `${window.location.origin}/reset-password`;

  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });
  if (error) throw new Error(error.message);
}

/** Sets a new password for whoever the current recovery session belongs to. */
export async function updatePassword(newPassword: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export async function logOut(): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function getUser(): Promise<SeshUser | null> {
  const supabase = getSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return null;
  return withProfile(mapSupabaseUser(session.user));
}

/**
 * Update user profile in Supabase (stance, level, name, etc.)
 */
export async function updateProfile(
  updates: {
    name?: string;
    stance?: 'Regular' | 'Goofy';
    level?: 'Beginner' | 'Intermediate' | 'Advanced';
    preferred_obstacles?: string[];
    share_location?: boolean;
    onboardingCompleted?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabase();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: 'Must be logged in' };

  // The profiles table uses snake_case column names, so onboardingCompleted
  // has to be renamed before it is sent to the database.
  const { onboardingCompleted, ...columns } = updates;
  const row: Record<string, unknown> = { ...columns };
  if (onboardingCompleted !== undefined) row.onboarding_completed = onboardingCompleted;

  if (Object.keys(row).length > 0) {
    const { error } = await supabase.from('profiles').update(row).eq('id', user.id);
    if (error) return { success: false, error: error.message };
  }

  // Also update auth user_metadata so middleware sees updated values
  // Map profile fields to user_metadata keys
  const metadataUpdates: Record<string, unknown> = {};
  if (updates.name !== undefined) metadataUpdates.name = updates.name;
  if (updates.stance !== undefined) metadataUpdates.stance = updates.stance;
  if (updates.level !== undefined) metadataUpdates.level = updates.level;
  if (updates.share_location !== undefined) metadataUpdates.shareLocation = updates.share_location;
  if (updates.onboardingCompleted !== undefined) metadataUpdates.onboardingCompleted = updates.onboardingCompleted;
  // preferred_obstacles is not stored in user_metadata

  if (Object.keys(metadataUpdates).length > 0) {
    const { error: metadataError } = await supabase.auth.updateUser({
      data: metadataUpdates,
    });
    if (metadataError) {
      // Don't fail the whole request if metadata update fails, just log it
      console.warn('Failed to update user metadata:', metadataError.message);
    }
    // On success the supabase-js client refreshes the session cookie by itself.
  }

  return { success: true };
}