import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { LOGIN_PATH, DEFAULT_AFTER_LOGIN_PATH, safeNextPath } from '@/lib/supabase/auth-redirect';

// Google OAuth comes back here (via Supabase) with a one-time `code`. Swapping
// it for a session on the server sets the auth cookies before the visitor
// reaches a protected page. Without this step the middleware saw no session on
// the way back and bounced them to the login page (WEB-322).
//
// This URL must be in Supabase Auth's Redirect URLs allow-list, or Supabase
// sends people to the project's Site URL instead.

// A relative Location, which the browser resolves against the URL it actually
// requested. request.url's origin can't be trusted for this: `next start`
// builds it from the hostname the server is listening on, not the Host the
// browser sent, so an absolute redirect could land on a different host from
// the one the session cookie was just set for. Every path passed here has been
// through safeNextPath or is a fixed path, so this can't redirect off the site.
function redirectToPath(path: string) {
  return new NextResponse(null, { status: 307, headers: { Location: path } });
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safeNextPath(searchParams.get('next'));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return redirectToPath(next);
    }
  }

  // No code (Google sign-in cancelled, or Supabase passed back an error) or
  // the exchange failed: back to the login page with a message, keeping `next`
  // so a retry still ends up in the right place.
  const params = new URLSearchParams({ error: 'auth_callback_failed' });
  if (next !== DEFAULT_AFTER_LOGIN_PATH) {
    params.set('next', next);
  }
  return redirectToPath(`${LOGIN_PATH}?${params}`);
}
