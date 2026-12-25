// Where the Spurs Women sign-in flow sends people, and how it carries the page
// they were trying to reach through Google OAuth and back (WEB-322).

export const LOGIN_PATH = '/spurs-women/login';
export const AUTH_CALLBACK_PATH = '/spurs-women/auth/callback';
export const DEFAULT_AFTER_LOGIN_PATH = '/spurs-women/profile';

// Only these go round the login flow: anything else is the default.
const AUTH_FLOW_PATHS = [LOGIN_PATH, AUTH_CALLBACK_PATH];

/**
 * Returns `next` if it is a path on this site, otherwise the default.
 *
 * `next` arrives in a query string anyone can craft, so without this the login
 * flow would be an open redirect (`?next=//evil.example`). Resolving it against
 * a placeholder origin and checking the origin is unchanged catches every form
 * that leaves the site (`//host`, `/\host`, `https://host`, control characters
 * that browsers strip) without listing them one by one.
 */
export function safeNextPath(next: string | string[] | null | undefined): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return DEFAULT_AFTER_LOGIN_PATH;
  }

  const placeholderOrigin = 'http://placeholder.invalid';
  let resolved: URL;
  try {
    resolved = new URL(value, placeholderOrigin);
  } catch {
    return DEFAULT_AFTER_LOGIN_PATH;
  }
  if (resolved.origin !== placeholderOrigin) {
    return DEFAULT_AFTER_LOGIN_PATH;
  }
  if (AUTH_FLOW_PATHS.some((path) => resolved.pathname === path || resolved.pathname.startsWith(`${path}/`))) {
    return DEFAULT_AFTER_LOGIN_PATH;
  }

  return `${resolved.pathname}${resolved.search}${resolved.hash}`;
}

/** The login page's path, carrying `next` unless it is just the default. */
export function loginPathWithNext(next: string): string {
  const safe = safeNextPath(next);
  if (safe === DEFAULT_AFTER_LOGIN_PATH) {
    return LOGIN_PATH;
  }
  return `${LOGIN_PATH}?${new URLSearchParams({ next: safe })}`;
}

/** The OAuth `redirectTo`: the callback route, carrying `next`. */
export function authCallbackUrl(origin: string, next: string): string {
  const url = new URL(AUTH_CALLBACK_PATH, origin);
  url.searchParams.set('next', safeNextPath(next));
  return url.toString();
}
