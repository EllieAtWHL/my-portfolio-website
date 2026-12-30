import { render, screen, fireEvent, within } from '@testing-library/react';
import MicrobrewGame from '../MicrobrewGame';

// The in-app rules (WEB-187): an overlay, so the game underneath is untouched.

describe('Microbrew rules', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens from the start screen, even before launch', () => {
    render(<MicrobrewGame playable={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));

    const dialog = screen.getByRole('dialog', { name: 'How to play' });
    expect(within(dialog).getByText(/Whoever has the most loyal customers at the end wins/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /One Free Elephant/ })).toHaveAttribute(
      'href',
      'https://www.onefreeelephant.co.uk/Microbrew/'
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close rules' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('takes its numbers from the engine', () => {
    render(<MicrobrewGame playable={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    const dialog = screen.getByRole('dialog', { name: 'How to play' });

    // The printed Brewery card's Manage prices.
    expect(dialog).toHaveTextContent('Overtime ($1):');
    expect(dialog).toHaveTextContent('3 Recipes ($2):');
    expect(dialog).toHaveTextContent('Hire Staff ($3):');
    expect(dialog).toHaveTextContent('Copper Upgrade ($4):');
    expect(dialog).toHaveTextContent('Manage, then Flush, then Advertise, then Manage');
    expect(dialog).toHaveTextContent('Perfect: no malts are different.');
    expect(dialog).toHaveTextContent('Smooth: 1 malt is different.');
    expect(dialog).toHaveTextContent('Muddled: 3 or more malts are different.');
    expect(dialog).toHaveTextContent('if all 12 customers are loyal');
    expect(dialog).toHaveTextContent('spicy, malty or sweet');
    expect(dialog).toHaveTextContent('Cash tops out at $49.');
  });

  it('opens mid-game and closes back to the same game', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    render(<MicrobrewGame playable />);
    fireEvent.click(screen.getByRole('button', { name: /play game/i }));
    fireEvent.click(screen.getByRole('button', { name: "Show Player Two's hand" }));
    fireEvent.click(screen.getAllByRole('button', { name: /return this recipe/i })[1]);
    expect(screen.getByText(/Player One, pick a malt/)).toBeInTheDocument();

    const open = screen.getByRole('button', { name: 'How to play' });
    open.focus();
    fireEvent.click(open);
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(/Player One, pick a malt/)).toBeInTheDocument();
    expect(open).toHaveFocus();
  });
});
