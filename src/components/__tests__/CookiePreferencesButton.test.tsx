import { render, screen, fireEvent } from '@testing-library/react';
import { CookiePreferencesButton } from '../CookiePreferencesButton';
import { useCookieConsent } from '../CookieConsentProvider';

jest.mock('../CookieConsentProvider', () => ({
  useCookieConsent: jest.fn(),
}));

describe('CookiePreferencesButton', () => {
  it('reopens the cookie banner', () => {
    const openPreferences = jest.fn();
    (useCookieConsent as jest.Mock).mockReturnValue({ openPreferences });

    render(<CookiePreferencesButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Cookie preferences' }));

    expect(openPreferences).toHaveBeenCalled();
  });

  it('uses the main-site secondary style by default', () => {
    (useCookieConsent as jest.Mock).mockReturnValue({ openPreferences: jest.fn() });

    render(<CookiePreferencesButton />);

    expect(screen.getByRole('button', { name: 'Cookie preferences' })).toHaveClass('secondary');
  });

  it('uses the spurs style with theme="spurs" and passes className through', () => {
    (useCookieConsent as jest.Mock).mockReturnValue({ openPreferences: jest.fn() });

    render(<CookiePreferencesButton theme="spurs" className="mt-2" />);

    const button = screen.getByRole('button', { name: 'Cookie preferences' });
    expect(button).toHaveClass('spurs-button', 'mt-2');
    expect(button).not.toHaveClass('secondary');
  });
});
