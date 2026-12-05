'use client';

import { createClient } from '@/lib/supabase/client';

/**
 * Deletes the signed-in user's own account and everything attached to it.
 * Spots they submitted stay on the map without their name, which is what the
 * Privacy Policy promises other skaters relying on those spots.
 */
export async function deleteMyAccount(): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.message);
}
