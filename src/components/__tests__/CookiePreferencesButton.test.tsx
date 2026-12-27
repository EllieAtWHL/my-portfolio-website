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

  // One style everywhere: inside Spurs Women, spurs-theme.css gives the
  // secondary level its Spurs colours.
  it('uses the secondary style and passes className through', () => {
    (useCookieConsent as jest.Mock).mockReturnValue({ openPreferences: jest.fn() });

    render(<CookiePreferencesButton className="mt-2" />);

    expect(screen.getByRole('button', { name: 'Cookie preferences' })).toHaveClass('button', 'secondary', 'mt-2');
  });
});
