import { type NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Refresh the session if it expired, and check who this is.
  // getClaims() checks the login token's signature right here when the
  // project signs tokens with asymmetric keys, instead of asking Supabase's
  // auth server on every request; with the older shared-secret keys it falls
  // back to that round-trip, as getUser() did. Either way it is verified.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = (claimsData?.claims?.sub as string | undefined) ?? null;
  const user = userId ? { id: userId } : null;

  // Protected routes that require authentication
  // Spot pages are public so skaters can browse before signing up.
  // Starting or joining a session asks them to sign in (see the session cards).
  // /profile and /settings show guests a "sign in" screen of their own
  // (SignInGate), so they are not redirected here.
  const protectedPaths = ['/add-spot'];
  const isProtectedPath = protectedPaths.some((path) =>
    request.nextUrl.pathname.startsWith(path)
  );

  if (isProtectedPath && !user) {
    const redirectUrl = new URL('/login', request.url);
    redirectUrl.searchParams.set('redirect', request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // The review queue is for admins only, and nobody else should be able to
  // tell it exists. Show them exactly what a made-up address shows: the
  // "Spot not found" page with a real 404, decided before anything renders.
  // (The database is what really guards the data; this hides the page.)
  if (request.nextUrl.pathname.startsWith('/backroom')) {
    let admin = false;
    if (user) {
      const { data } = await supabase
        .from('profiles')
        .select('is_admin')
        .eq('id', user.id)
        .maybeSingle();
      admin = Boolean(data?.is_admin);
    }
    if (!admin) {
      const hidden = NextResponse.rewrite(new URL('/__not-found', request.url));
      // Keep any refreshed login cookies.
      supabaseResponse.cookies.getAll().forEach((cookie) => hidden.cookies.set(cookie));
      return hidden;
    }
  }

  // Redirect authenticated users away from auth pages
  const authPaths = ['/login', '/signup'];
  const isAuthPath = authPaths.some((path) =>
    request.nextUrl.pathname.startsWith(path)
  );

  if (isAuthPath && user) {
    return NextResponse.redirect(new URL('/explore', request.url));
  }

  return supabaseResponse;
}

export const config = {
  // Only the paths this middleware actually decides anything about.
  //
  // It previously ran on nearly every request and called supabase.auth
  // .getUser() each time, which is a round-trip to Supabase's auth server
  // before the page could even start rendering — on the landing page, the
  // map, every spot, /terms, /privacy. Those pages read public data with the
  // anon key and do their own auth in the browser, so none of them needed it.
  matcher: [
    '/add-spot/:path*',
    '/backroom',
    '/backroom/:path*',
    '/login',
    '/signup',
  ],
};