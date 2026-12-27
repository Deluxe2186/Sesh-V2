import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// /explore, /heatmap and /spot/[id] are cached pages (revalidate = 60), so an
// approval or rejection in the review queue did not reach visitors: Netlify
// kept serving the old HTML. The review queue calls this after each change
// so those pages are rebuilt on the next visit. Admins only.

export const dynamic = 'force-dynamic';

const SPOT_ID = /^[a-z0-9-]{1,100}$/i;

export async function POST(request: NextRequest) {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { data } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .maybeSingle();
  if (!data?.is_admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  let spotId: string | null = null;
  try {
    const body = (await request.json()) as { spotId?: unknown };
    if (typeof body.spotId === 'string' && SPOT_ID.test(body.spotId)) spotId = body.spotId;
  } catch {
    // No body: refresh the lists only.
  }

  revalidatePath('/explore');
  revalidatePath('/heatmap');
  if (spotId) revalidatePath(`/spot/${spotId}`);

  return NextResponse.json({ revalidated: true });
}
