import {
  safeNextPath,
  loginPathWithNext,
  authCallbackUrl,
  DEFAULT_AFTER_LOGIN_PATH,
  LOGIN_PATH,
} from '../auth-redirect';

describe('safeNextPath', () => {
  it.each(['/spurs-women/admin', '/spurs-women/admin?tab=players', '/spurs-women/profile/settings#top'])(
    'keeps a path on this site: %s',
    (path) => {
      expect(safeNextPath(path)).toBe(path);
    }
  );

  it.each([
    [undefined],
    [null],
    [''],
    ['spurs-women/admin'],
    ['https://evil.example/'],
    ['//evil.example'],
    ['/\\evil.example'],
    ['\\\\evil.example'],
    ['/\t/evil.example'],
    ['javascript:alert(1)'],
  ])('falls back to the default for %p', (value) => {
    expect(safeNextPath(value)).toBe(DEFAULT_AFTER_LOGIN_PATH);
  });

  it('does not send people back round the login flow', () => {
    expect(safeNextPath('/spurs-women/login')).toBe(DEFAULT_AFTER_LOGIN_PATH);
    expect(safeNextPath('/spurs-women/login?next=/spurs-women/admin')).toBe(DEFAULT_AFTER_LOGIN_PATH);
    expect(safeNextPath('/spurs-women/auth/callback?code=x')).toBe(DEFAULT_AFTER_LOGIN_PATH);
  });

  it('does not treat a path that only starts with the same letters as the login page as part of it', () => {
    expect(safeNextPath('/spurs-women/login-help')).toBe('/spurs-women/login-help');
  });

  it('uses the first value when a query parameter is repeated', () => {
    expect(safeNextPath(['/spurs-women/admin', '//evil.example'])).toBe('/spurs-women/admin');
  });
});

describe('loginPathWithNext', () => {
  it('carries the requested page as an encoded next parameter', () => {
    expect(loginPathWithNext('/spurs-women/admin?tab=players')).toBe(
      `${LOGIN_PATH}?next=%2Fspurs-women%2Fadmin%3Ftab%3Dplayers`
    );
  });

  it('leaves next off when it would only be the default', () => {
    expect(loginPathWithNext(DEFAULT_AFTER_LOGIN_PATH)).toBe(LOGIN_PATH);
    expect(loginPathWithNext('//evil.example')).toBe(LOGIN_PATH);
  });
});

describe('authCallbackUrl', () => {
  it('points at the callback route on the given origin, with next', () => {
    const url = new URL(authCallbackUrl('https://example.com', '/spurs-women/admin'));
    expect(url.origin).toBe('https://example.com');
    expect(url.pathname).toBe('/spurs-women/auth/callback');
    expect(url.searchParams.get('next')).toBe('/spurs-women/admin');
  });

  it('replaces an unsafe next with the default', () => {
    const url = new URL(authCallbackUrl('https://example.com', 'https://evil.example'));
    expect(url.searchParams.get('next')).toBe(DEFAULT_AFTER_LOGIN_PATH);
  });
});
