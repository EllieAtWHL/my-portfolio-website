import { fireEvent, render, screen } from '@testing-library/react';
import { GameStart } from '../GameStart';

function renderGameStart() {
  const handlers = { onStartGame: jest.fn(), onShowStats: jest.fn(), onShowRules: jest.fn() };
  render(<GameStart {...handlers} />);
  return handlers;
}

describe('GameStart', () => {
  it('links "Buy Physical Copy" to the Badgers From Mars UK shop, as a real link in a new tab', () => {
    renderGameStart();
    // A real <a>, not a window.open() click handler: the old /buy-regicide/
    // destination quietly turned into a redirect and nothing caught it.
    const link = screen.getByRole('link', { name: /buy a physical copy/i });
    expect(link).toHaveAttribute('href', 'https://badgersfrommars.com/en-gb/collections/all');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    // The whole card is the link, so its text isn't underlined on hover.
    expect(link).toHaveClass('no-underline', 'hover:no-underline');
  });

  it('links Badgers From Mars in the intro with the site link style', () => {
    renderGameStart();
    expect(screen.getByRole('link', { name: 'Badgers From Mars' })).toHaveClass('highlight-link');
  });

  it('opens the rules from the "Learn to Play" card', () => {
    const { onShowRules } = renderGameStart();
    fireEvent.click(screen.getByText('Learn to Play'));
    expect(onShowRules).toHaveBeenCalled();
  });
});
