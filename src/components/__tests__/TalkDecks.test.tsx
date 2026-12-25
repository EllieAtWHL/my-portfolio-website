import { fireEvent, render, screen } from '@testing-library/react';
import { TalkDecks, type TalkDeck } from '../TalkDecks';
import { useCookieConsent } from '../CookieConsentProvider';

jest.mock('../CookieConsentProvider', () => ({
  useCookieConsent: jest.fn(),
}));

const deck = (n: number, label?: string): TalkDeck => ({
  label,
  src: `https://docs.google.com/presentation/d/e/2PACX-${n}/pubembed`,
  href: `https://docs.google.com/presentation/d/e/2PACX-${n}/pub`,
  title: `Deck ${n}`,
  linkLabel: `View deck ${n}`,
});

const iframes = () => screen.queryAllByTitle(/^Deck /).map((f) => f.getAttribute('title'));

describe('TalkDecks', () => {
  beforeEach(() => {
    (useCookieConsent as jest.Mock).mockReturnValue({
      hasConsent: (category: string) => category === 'embeds',
      isConsentKnown: true,
      openPreferences: jest.fn(),
    });
  });

  it('shows a single deck without tabs, or a heading when it is labelled', () => {
    const { rerender } = render(<TalkDecks decks={[deck(1)]} />);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(iframes()).toEqual(['Deck 1']);

    // A talk given at several events where only one event has a deck still names the event.
    rerender(<TalkDecks decks={[deck(1, "Irish Dreamin' · March 2025")]} />);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: "Irish Dreamin' · March 2025" })).toBeInTheDocument();
  });

  it('gives several decks a tab each, the first selected, rendering only the selected deck (WEB-314)', () => {
    render(<TalkDecks decks={[deck(1, 'Newest'), deck(2, 'Middle'), deck(3, 'Oldest')]} />);

    expect(screen.getByRole('tab', { name: 'Newest' })).toHaveAttribute('aria-selected', 'true');
    expect(iframes()).toEqual(['Deck 1']);
    // The tab names the event, so there's no separate heading per deck.
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Oldest' }));
    expect(iframes()).toEqual(['Deck 3']);
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'aria-labelledby',
      screen.getByRole('tab', { name: 'Oldest' }).id
    );

    // Arrow keys move between tabs, wrapping round (TabNavigation).
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Oldest' }), { key: 'ArrowRight' });
    expect(iframes()).toEqual(['Deck 1']);
    expect(screen.getByRole('link', { name: 'Open the slides in a new tab' })).toHaveAttribute(
      'href',
      'https://docs.google.com/presentation/d/e/2PACX-1/pub'
    );
  });

  it("shows each deck's own link in place of the embed until embedded content is allowed", () => {
    (useCookieConsent as jest.Mock).mockReturnValue({
      hasConsent: () => false,
      isConsentKnown: true,
      openPreferences: jest.fn(),
    });
    render(<TalkDecks decks={[deck(1, 'Newest'), deck(2, 'Middle')]} />);

    expect(iframes()).toEqual([]);
    expect(screen.getByRole('link', { name: 'View deck 1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Middle' }));
    expect(screen.getByRole('link', { name: 'View deck 2' })).toBeInTheDocument();
  });
});
