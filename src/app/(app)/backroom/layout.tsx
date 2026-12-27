import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';

// Decided per request from the visitor's login, never cached.
export const dynamic = 'force-dynamic';

/**
 * Whether this visitor may use the review queue, checked on the server
 * before anything is sent. The database is what really guards the data
 * (is_sesh_admin() in its policies); this only keeps the page itself hidden.
 */
const isAdmin = cache(async (): Promise<boolean> => {
  try {
    const supabase = createClient(cookies());
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { data } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();
    return Boolean(data?.is_admin);
  } catch {
    return false;
  }
});

// Only admins see a title that says what this page is.
export async function generateMetadata(): Promise<Metadata> {
  if (!(await isAdmin())) return {};
  return {
    title: 'Review queue',
    robots: { index: false, follow: false },
  };
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Anyone else gets the same "Spot not found" page as a made-up address,
  // so the page gives away nothing about existing.
  if (!(await isAdmin())) notFound();
  return <>{children}</>;
}
