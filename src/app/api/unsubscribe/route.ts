import { createClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

// Turns off session reminder emails. The token in the email is the only key,
// so this works from any mail app without signing in. Mail apps that support
// one-click unsubscribe (Gmail, Apple Mail) POST here directly; the
// /unsubscribe page POSTs here when someone taps the link in the email.
// Uses the public key: the database function only accepts a valid token.

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function tokenFrom(request: NextRequest): Promise<string | null> {
  const fromQuery = request.nextUrl.searchParams.get('token');
  if (fromQuery) return fromQuery;
  const type = request.headers.get('content-type') ?? '';
  try {
    if (type.includes('application/json')) {
      const body = (await request.json()) as { token?: unknown };
      return typeof body.token === 'string' ? body.token : null;
    }
    if (type.includes('form')) {
      const form = await request.formData();
      const token = form.get('token');
      return typeof token === 'string' ? token : null;
    }
  } catch {
    return null;
  }
  return null;
}

export async function POST(request: NextRequest) {
  const token = await tokenFrom(request);
  if (!token || !UUID.test(token)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ ok: false }, { status: 500 });

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc('unsubscribe_email_reminders', { p_token: token });
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: data === true }, { status: data === true ? 200 : 404 });
}
