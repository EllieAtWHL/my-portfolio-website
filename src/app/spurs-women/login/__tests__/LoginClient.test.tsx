import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginClient from '../LoginClient';
import { createClient } from '@/lib/supabase/client';

jest.mock('@/lib/supabase/client', () => ({
  createClient: jest.fn(),
}));

const mockCreateClient = createClient as jest.Mock;

describe('LoginClient', () => {
  let signInWithOAuth: jest.Mock;

  beforeEach(() => {
    signInWithOAuth = jest.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockReturnValue({ auth: { signInWithOAuth } });
  });

  it('sends Google back through the auth callback, carrying the page to return to (WEB-322)', async () => {
    render(<LoginClient next="/spurs-women/admin?tab=players" />);

    fireEvent.click(screen.getByRole('button', { name: /sign in with google/i }));

    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalled());
    const redirectTo = new URL(signInWithOAuth.mock.calls[0][0].options.redirectTo);
    expect(signInWithOAuth.mock.calls[0][0].provider).toBe('google');
    expect(redirectTo.origin).toBe(window.location.origin);
    expect(redirectTo.pathname).toBe('/spurs-women/auth/callback');
    expect(redirectTo.searchParams.get('next')).toBe('/spurs-women/admin?tab=players');
  });

  it('shows an error passed in on arrival, e.g. from a failed callback', () => {
    render(<LoginClient next="/spurs-women/profile" initialError="Sign-in did not complete. Please try again." />);

    expect(screen.getByRole('alert')).toHaveTextContent('Sign-in did not complete');
  });

  it('shows the error Supabase returns when sign-in cannot start', async () => {
    signInWithOAuth.mockResolvedValue({ error: { message: 'Provider is disabled' } });
    render(<LoginClient next="/spurs-women/profile" />);

    fireEvent.click(screen.getByRole('button', { name: /sign in with google/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Provider is disabled');
  });
});
