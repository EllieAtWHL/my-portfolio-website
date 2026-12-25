import type { NextRequest } from 'next/server';
import { GET } from '../route';
import { createClient } from '@/lib/supabase/server';

jest.mock('@/lib/supabase/server', () => ({
  createClient: jest.fn(),
}));

const mockCreateClient = createClient as jest.Mock;

// Only `nextUrl` is read; a real NextRequest can't be built under jsdom (see
// src/lib/supabase/__tests__/middleware.test.ts).
function makeRequest(pathAndQuery: string): NextRequest {
  return { nextUrl: new URL(`http://localhost${pathAndQuery}`) } as unknown as NextRequest;
}

function mockExchange(error: { message: string } | null) {
  const exchangeCodeForSession = jest.fn().mockResolvedValue({ data: {}, error });
  mockCreateClient.mockResolvedValue({ auth: { exchangeCodeForSession } });
  return exchangeCodeForSession;
}

describe('GET /spurs-women/auth/callback', () => {
  beforeEach(() => {
    mockCreateClient.mockReset();
  });

  it('exchanges the code and redirects to next', async () => {
    const exchange = mockExchange(null);

    const response = await GET(
      makeRequest('/spurs-women/auth/callback?code=abc&next=%2Fspurs-women%2Fadmin%3Ftab%3Dplayers')
    );

    expect(exchange).toHaveBeenCalledWith('abc');
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/spurs-women/admin?tab=players');
  });

  it('redirects to the profile when there is no next', async () => {
    mockExchange(null);

    const response = await GET(makeRequest('/spurs-women/auth/callback?code=abc'));

    expect(response.headers.get('location')).toBe('/spurs-women/profile');
  });

  it('redirects with a relative Location, so it never depends on the origin the server thinks it has', async () => {
    mockExchange(null);

    const response = await GET(makeRequest('/spurs-women/auth/callback?code=abc&next=%2Fspurs-women%2Fadmin'));

    expect(response.headers.get('location')!.startsWith('/')).toBe(true);
    expect(response.headers.get('location')!.startsWith('//')).toBe(false);
  });

  it('never redirects off the site, whatever next says', async () => {
    mockExchange(null);

    const response = await GET(makeRequest('/spurs-women/auth/callback?code=abc&next=%2F%2Fevil.example'));

    expect(response.headers.get('location')).toBe('/spurs-women/profile');
  });

  it('goes back to the login page with an error, keeping next, when the exchange fails', async () => {
    mockExchange({ message: 'invalid code' });

    const response = await GET(makeRequest('/spurs-women/auth/callback?code=bad&next=%2Fspurs-women%2Fadmin'));

    const location = new URL(response.headers.get('location')!, 'http://localhost');
    expect(location.pathname).toBe('/spurs-women/login');
    expect(location.searchParams.get('error')).toBe('auth_callback_failed');
    expect(location.searchParams.get('next')).toBe('/spurs-women/admin');
  });

  it('goes back to the login page with an error, without calling Supabase, when there is no code', async () => {
    const response = await GET(makeRequest('/spurs-women/auth/callback?error=access_denied'));

    const location = new URL(response.headers.get('location')!, 'http://localhost');
    expect(mockCreateClient).not.toHaveBeenCalled();
    expect(location.pathname).toBe('/spurs-women/login');
    expect(location.searchParams.get('error')).toBe('auth_callback_failed');
    expect(location.searchParams.has('next')).toBe(false);
  });
});
