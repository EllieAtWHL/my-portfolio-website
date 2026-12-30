import { render, screen, fireEvent, within } from '@testing-library/react';
import MicrobrewGame from '../MicrobrewGame';

// Drives the placeholder setup UI end to end against the deterministic shuffle
// fixture documented in src/lib/microbrew/__tests__/game.test.ts
// (Math.random pinned to 0: player one goes first, player two holds
// recipe-03 (dark) + recipe-07 (light) and must return one).

function startFixtureGame() {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  render(<MicrobrewGame playable />);
  fireEvent.change(screen.getByLabelText("Player One's name"), { target: { value: 'Alice' } });
  fireEvent.change(screen.getByLabelText("Player Two's name"), { target: { value: 'Bob' } });
  fireEvent.click(screen.getByRole('button', { name: /play game/i }));
}

describe('MicrobrewGame', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows "Coming soon" and cannot be started when not playable', () => {
    render(<MicrobrewGame playable={false} />);

    expect(screen.getByRole('button', { name: /play game/i })).toBeDisabled();
    expect(screen.getByText('Coming soon')).toBeInTheDocument();
  });

  it('keeps the second player’s hand hidden until they ask to see it', () => {
    startFixtureGame();

    expect(screen.getByText(/Alice, look away/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /return this recipe/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: "Show Bob's hand" }));
    expect(screen.getAllByRole('button', { name: /return this recipe/i })).toHaveLength(2);
  });

  it('shows each player’s recipe backs (colour tiers) publicly', () => {
    startFixtureGame();

    const bob = screen.getByRole('region', { name: "Bob's brewery" });
    expect(within(bob).getByText('Recipe backs:').parentElement).toHaveTextContent(/dark\s*light/);
  });

  /** Plays both setup choices; afterwards Alice's hop is at column 2, slot 2 (1-indexed). */
  function completeFixtureSetup() {
    startFixtureGame();
    fireEvent.click(screen.getByRole('button', { name: "Show Bob's hand" }));
    fireEvent.click(screen.getAllByRole('button', { name: /return this recipe/i })[1]);
    fireEvent.click(screen.getByRole('button', { name: /column 2, slot 2 from the bottom/i }));
    fireEvent.click(screen.getByRole('button', { name: /column 3, slot 2 from the bottom/i }));
  }

  const aliceSlot = (label: RegExp) =>
    within(screen.getByRole('region', { name: "Alice's brewery" })).getByRole('button', {
      name: new RegExp(label.source, 'i'),
    });

  it('runs setup through the recipe return and both hop swaps', () => {
    startFixtureGame();

    fireEvent.click(screen.getByRole('button', { name: "Show Bob's hand" }));
    fireEvent.click(screen.getAllByRole('button', { name: /return this recipe/i })[1]);

    expect(screen.getByText(/Alice, pick a malt/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /column 2, slot 2 from the bottom/i }));

    expect(screen.getByText(/Bob, pick a malt/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /column 3, slot 2 from the bottom/i }));

    expect(screen.getByRole('heading', { name: "Round 1 · Alice's turn" })).toBeInTheDocument();
    expect(screen.getByText(/Tin: 22 tokens/)).toBeInTheDocument();
    expect(screen.getByText(/Alice, send one of your 2 ready brewers/)).toBeInTheDocument();
    // Both Coppers are read-only (images) until someone brews.
    expect(screen.getByRole('img', { name: /column 2, slot 2 from the bottom: hops$/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /column 3, slot 2 from the bottom: hops$/i })).toBeInTheDocument();
  });

  const jobSpace = (name: RegExp) => screen.getByRole('button', { name });

  it('places brewers on the Brewery, passing the turn after each placement', () => {
    completeFixtureSetup();

    fireEvent.click(jobSpace(/^Mash/));
    expect(screen.getByRole('heading', { name: "Round 1 · Bob's turn" })).toBeInTheDocument();
    expect(jobSpace(/^Mash/)).toHaveAccessibleName(/Alice's brewer/);
    expect(screen.getByRole('status')).toHaveTextContent('Alice sends a brewer to Mash.');

    // Bob can take the space; Alice's brewer goes home.
    fireEvent.click(jobSpace(/^Mash/));
    expect(screen.getByRole('status')).toHaveTextContent("sending Alice's brewer back");
    expect(screen.getByRole('heading', { name: "Round 1 · Alice's turn" })).toBeInTheDocument();
    expect(jobSpace(/^Mash/)).toBeEnabled();

    // ...but Bob can't then replace his own brewer.
    fireEvent.click(jobSpace(/^Break/));
    expect(jobSpace(/^Mash/)).toBeDisabled();
    expect(jobSpace(/^Mash/)).toHaveTextContent('You already have a brewer here');
  });

  it("offers a free Brew to the opponent when a brewer goes to the Brewmaster's space", () => {
    completeFixtureSetup();

    // Alice earns $1 on Break, then pays it for Overtime at Manage, where the Brewmaster starts.
    fireEvent.click(jobSpace(/^Break/));
    fireEvent.click(jobSpace(/^Mash/));
    fireEvent.click(jobSpace(/^Manage/));
    expect(screen.getByRole('button', { name: /^3 Recipes/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^3 Recipes/ })).toHaveTextContent('Costs $2');
    fireEvent.click(screen.getByRole('button', { name: /^Overtime/ }));
    expect(screen.getByRole('status')).toHaveTextContent("Alice's brewer on Break goes back to their Ready Area.");
    expect(screen.getByRole('heading', { name: "Round 1 · Bob's free Brew" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'No thanks' }));
    expect(screen.getByRole('heading', { name: "Round 1 · Bob's turn" })).toBeInTheDocument();
  });

  it('brews: pick a token, swap it along a line, keep going, then end the brew', () => {
    completeFixtureSetup();
    fireEvent.click(jobSpace(/^Brew space 1/));

    // A yellow whose only neighbour is another yellow can't be picked.
    expect(aliceSlot(/column 1, slot 4 from the bottom/i)).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(aliceSlot(/column 2, slot 2 from the bottom: hops$/));
    expect(screen.getByText(/pick a highlighted neighbour/)).toBeInTheDocument();
    expect(aliceSlot(/column 2, slot 2 from the bottom/i)).toHaveAttribute('aria-pressed', 'true');

    // A hop can swap with any of its 4 diagonal neighbours.
    fireEvent.click(aliceSlot(/column 1, slot 1 from the bottom/i));
    expect(screen.getByText(/Alice is brewing: 1 swap so far/)).toBeInTheDocument();
    expect(aliceSlot(/column 1, slot 1 from the bottom: hops$/)).toHaveAttribute('aria-pressed', 'true');
    expect(aliceSlot(/column 2, slot 2 from the bottom: light malt$/)).toBeInTheDocument();

    // Mid-chain, other tokens can't be picked - only the moving hop's targets.
    expect(aliceSlot(/column 4, slot 4 from the bottom/i)).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'End brew' }));
    expect(screen.getByRole('status')).toHaveTextContent('Alice brews: 1 swap.');
    expect(screen.queryByRole('button', { name: 'End brew' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Round 1 · Bob's turn" })).toBeInTheDocument();
  });

  it('lets the player cancel or change their pick before the first swap', () => {
    completeFixtureSetup();
    fireEvent.click(jobSpace(/^Brew space 1/));

    fireEvent.click(aliceSlot(/column 2, slot 2 from the bottom: hops$/));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(aliceSlot(/column 2, slot 2 from the bottom/i)).toHaveAttribute('aria-pressed', 'false');

    // Picking the same token again un-picks it.
    fireEvent.click(aliceSlot(/column 2, slot 2 from the bottom: hops$/));
    fireEvent.click(aliceSlot(/column 2, slot 2 from the bottom: hops$/));
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it("keeps each player's secret cards hidden until they ask, and hides them again when the turn passes", () => {
    completeFixtureSetup();
    const panel = (name: string) => screen.getByRole('region', { name: `${name}'s brewery` });

    expect(within(panel('Bob')).queryByRole('button', { name: 'Show my cards' })).not.toBeInTheDocument();
    fireEvent.click(within(panel('Alice')).getByRole('button', { name: 'Show my cards' }));
    expect(within(panel('Alice')).getByText('Your secret reputation cards')).toBeInTheDocument();

    fireEvent.click(jobSpace(/^Mash/));
    expect(within(panel('Alice')).queryByText('Your secret reputation cards')).not.toBeInTheDocument();
    expect(within(panel('Alice')).queryByRole('button', { name: 'Show my cards' })).not.toBeInTheDocument();
    expect(within(panel('Bob')).getByRole('button', { name: 'Show my cards' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    // Bob acts, and when it's Alice's turn again her cards start hidden.
    fireEvent.click(jobSpace(/^Break/));
    expect(within(panel('Alice')).getByRole('button', { name: 'Show my cards' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('bottles a column onto a recipe, then asks the owner which token ferments', () => {
    completeFixtureSetup();
    fireEvent.click(jobSpace(/^Bottle/));

    // The first revealed recipe is recipe-04 (y, y, b, b); Alice's column 1 is all light malt.
    fireEvent.click(screen.getAllByRole('button', { name: 'Use this recipe' })[0]);
    fireEvent.click(aliceSlot(/column 1, slot 1 from the bottom/));
    expect(screen.getByText('Column 1 chosen.')).toBeInTheDocument();

    // Swap spaces 1 and 3 (both light malts, so nothing visibly changes), then bottle.
    fireEvent.click(screen.getByRole('button', { name: /^Space 1 \(marked light malt\)/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Space 3 \(marked dark malt\)/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Bottle the medium YYBB' }));

    expect(screen.getByRole('heading', { name: 'Round 1 · Fermenting' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Space 1 .*Discarded$/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Space 3 .*Contaminates$/ }));

    expect(screen.getByRole('heading', { name: "Round 1 · Bob's turn" })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent("Alice's medium YYBB ferments: a light malt contaminates it.");
    expect(screen.getByRole('img', { name: /column 1, slot 1 from the bottom: empty/i })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: "Alice's brewery" })).getByText('Fermenting')).toBeInTheDocument();
  });

  it('flushes: swaps a hop in the Copper for a malt chosen from the tin', () => {
    completeFixtureSetup();
    fireEvent.click(jobSpace(/^Flush/));

    // The tin holds 1 medium malt (Bob's setup swap).
    expect(screen.getByText(/The tin has 2 light, 1 medium and 15 dark malts/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Medium' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(screen.getByRole('status')).toHaveTextContent('Alice swaps 1 hop for malts from the tin.');
    expect(
      within(screen.getByRole('region', { name: "Alice's brewery" })).getByRole('img', {
        name: /column 2, slot 2 from the bottom: medium malt/i,
      })
    ).toBeInTheDocument();
  });

  it('returns to the start screen on New game', () => {
    startFixtureGame();

    fireEvent.click(screen.getByRole('button', { name: 'New game' }));
    expect(screen.getByRole('heading', { name: 'MICROBREW' })).toBeInTheDocument();
  });

  describe('with the keyboard (WEB-186)', () => {
    const aliceCopperButtons = () =>
      within(screen.getByRole('group', { name: "Alice's Copper" })).getAllByRole('button');

    it('catches the focus when a "Show" button takes itself away', () => {
      startFixtureGame();
      const show = screen.getByRole('button', { name: "Show Bob's hand" });
      show.focus();
      fireEvent.click(show);
      expect(screen.getByText(/Bob, choose a recipe to shuffle back/)).toHaveFocus();
    });

    it('makes the Copper one Tab stop, moved with the arrow keys', () => {
      completeFixtureSetup();
      fireEvent.click(jobSpace(/^Brew space 1/));

      expect(aliceCopperButtons().filter((button) => button.tabIndex === 0)).toHaveLength(1);
      expect(screen.getByRole('group', { name: "Alice's Copper" })).toHaveAccessibleDescription(/arrow keys/);

      const hop = aliceSlot(/column 2, slot 2 from the bottom: hops$/);
      hop.focus();
      fireEvent.keyDown(hop, { key: 'ArrowUp' });
      expect(aliceSlot(/column 2, slot 3 from the bottom/)).toHaveFocus();
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
      expect(aliceSlot(/column 1, slot 3 from the bottom/)).toHaveFocus();
      expect(aliceSlot(/column 1, slot 3 from the bottom/)).toHaveAttribute('tabindex', '0');
      expect(hop).toHaveAttribute('tabindex', '-1');
      // Across the columns the arrows keep to the row, so opposite keys undo each other.
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
      expect(aliceSlot(/column 2, slot 3 from the bottom/)).toHaveFocus();
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
      expect(aliceSlot(/column 3, slot 3 from the bottom/)).toHaveFocus();
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
      expect(aliceSlot(/column 1, slot 3 from the bottom/)).toHaveFocus();
    });

    it('plays a whole Brew chain without losing focus, and Escape drops a pick', () => {
      completeFixtureSetup();
      fireEvent.click(jobSpace(/^Brew space 1/));

      const hop = aliceSlot(/column 2, slot 2 from the bottom: hops$/);
      hop.focus();
      fireEvent.click(hop);
      // The highlighted targets say so in words.
      expect(aliceSlot(/^Swap here: column 1, slot 1 from the bottom/)).toBeInTheDocument();
      fireEvent.keyDown(hop, { key: 'Escape' });
      expect(hop).toHaveAttribute('aria-pressed', 'false');
      expect(screen.queryByText(/^Swap here/)).not.toBeInTheDocument();

      fireEvent.click(hop);
      const target = aliceSlot(/^Swap here: column 1, slot 1 from the bottom/);
      target.focus();
      fireEvent.click(target);
      // The moving hop can't be clicked mid-chain, but it keeps the focus so the
      // arrow keys carry on from it.
      const moved = aliceSlot(/column 1, slot 1 from the bottom: hops$/);
      expect(moved).toHaveFocus();
      expect(moved).toHaveAttribute('aria-disabled', 'true');
      fireEvent.keyDown(moved, { key: 'Escape' });
      expect(screen.getByText(/Alice is brewing: 1 swap so far/)).toBeInTheDocument();

      // Ending the brew takes the button away: focus lands on the action heading.
      const endBrew = screen.getByRole('button', { name: 'End brew' });
      endBrew.focus();
      fireEvent.click(endBrew);
      expect(screen.getByRole('heading', { name: "Round 1 · Bob's turn" })).toHaveFocus();
    });
  });

  describe('on phones and touch screens (WEB-185)', () => {
    afterEach(() => {
      // jsdom has no scrollIntoView; the tests below stub it on the prototype.
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    });

    it('gives every button the 44px touch target, and Copper tokens a 44px-tall tap area', () => {
      completeFixtureSetup();

      const wrapper = screen.getByRole('heading', { name: /Round 1/ }).closest('.max-w-6xl');
      expect(wrapper).toHaveClass('max-md:[&_button]:min-h-11', 'pointer-coarse:[&_button]:min-h-11');
      fireEvent.click(jobSpace(/^Brew space 1/));
      expect(aliceSlot(/column 1, slot 1 from the bottom/)).toHaveStyle({ height: '44px' });
    });

    it('brings the next decision into view when it is off screen', () => {
      const scrollIntoView = jest.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      completeFixtureSetup();
      scrollIntoView.mockClear();

      // As if the player had scrolled down to the Brewery to tap Brew: the action panel is above the screen.
      const panel = screen.getByRole('heading', { name: /Round 1/ }).closest('section')!;
      jest.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ top: -600 } as DOMRect);
      fireEvent.click(jobSpace(/^Brew space 1/));

      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.contexts[0]).toBe(panel);
    });

    it('leaves the page alone when the next decision is already on screen', () => {
      const scrollIntoView = jest.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      completeFixtureSetup();
      scrollIntoView.mockClear();

      const panel = screen.getByRole('heading', { name: /Round 1/ }).closest('section')!;
      jest.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ top: 120 } as DOMRect);
      fireEvent.click(jobSpace(/^Brew space 1/));
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("still scrolls when the panel's top is hidden under the site's fixed navbar", () => {
      const scrollIntoView = jest.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      completeFixtureSetup();
      scrollIntoView.mockClear();

      const panel = screen.getByRole('heading', { name: /Round 1/ }).closest('section')!;
      jest.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ top: 30 } as DOMRect);
      fireEvent.click(jobSpace(/^Brew space 1/));
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it('on a narrow screen, puts the brewing player and their Copper before the Brewery in the page order', () => {
      const original = window.matchMedia;
      window.matchMedia = jest.fn().mockImplementation((query: string) => ({
        matches: query === '(width < 48rem)',
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }));
      try {
        completeFixtureSetup();
        const brewery = () => screen.getByRole('heading', { name: 'Brewery' });
        const alice = () => screen.getByRole('region', { name: "Alice's brewery" });
        // Placing: the Brewery comes first, as on desktop.
        expect(brewery().compareDocumentPosition(alice()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        fireEvent.click(jobSpace(/^Brew space 1/));
        expect(alice().compareDocumentPosition(brewery()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        // The Copper comes straight after her name, before her cash and cards.
        const copper = within(alice()).getByRole('group', { name: "Alice's Copper" });
        const cash = within(alice()).getByText(/^Cash/);
        expect(copper.compareDocumentPosition(cash) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      } finally {
        window.matchMedia = original;
      }
    });
  });
});
