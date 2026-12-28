import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Card } from '../Card';

describe('Card Component', () => {
  it('renders with default props', () => {
    render(
      <Card>
        <p>Card content</p>
      </Card>
    );

    const card = screen.getByText('Card content').closest('[class*="--card-radius"]');
    expect(card).toBeInTheDocument();
    expect(card).toHaveClass('transition-all', 'duration-300', 'w-full', 'max-w-full');
    expect(card).toHaveClass('bg-light-panel', 'dark:bg-dark-panel', 'shadow-lg', 'p-6', 'no-hover');
  });

  it('applies variant classes correctly', () => {
    const { rerender } = render(
      <Card variant="highlight">
        <p>Highlight card</p>
      </Card>
    );
    let card = screen.getByText('Highlight card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('highlight');

    rerender(
      <Card variant="bordered">
        <p>Bordered card</p>
      </Card>
    );
    card = screen.getByText('Bordered card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('border-2', 'border-light-line', 'dark:border-dark-text-soft');

    rerender(
      <Card variant="accent">
        <p>Accent card</p>
      </Card>
    );
    card = screen.getByText('Accent card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('accent-card');

    rerender(
      <Card variant="spursAccent">
        <p>Spurs accent card</p>
      </Card>
    );
    card = screen.getByText('Spurs accent card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('spurs-accent-card');
  });

  it('applies padding classes correctly', () => {
    const { rerender } = render(
      <Card padding="sm">
        <p>Small padding</p>
      </Card>
    );
    let card = screen.getByText('Small padding').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('p-4');

    rerender(
      <Card padding="lg">
        <p>Large padding</p>
      </Card>
    );
    card = screen.getByText('Large padding').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('p-8');
  });

  it('applies accent variant with padding', () => {
    render(
      <Card variant="accent" padding="sm">
        <p>Accent card with small padding</p>
      </Card>
    );

    const card = screen.getByText('Accent card with small padding').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('accent-card', 'p-4');
  });

  it('disables hover effects when hover is false', () => {
    render(
      <Card hover={false}>
        <p>No hover</p>
      </Card>
    );

    const card = screen.getByText('No hover').closest('[class*="--card-radius"]');
    expect(card).not.toHaveClass('hover:shadow-xl', 'hover:-translate-y-1');
  });

  // WEB-362: the accent variants lift in their own CSS, so the Tailwind lift on
  // top of it doubled the rise to 8px.
  it.each(['accent', 'spursAccent'] as const)('leaves the hover lift of a clickable %s card to its CSS', (variant) => {
    render(
      <Card variant={variant} clickable>
        <p>Accent link card</p>
      </Card>
    );

    const card = screen.getByText('Accent link card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('hover-enabled');
    expect(card).not.toHaveClass('hover:shadow-xl', 'hover:-translate-y-1');
  });

  it('adds cursor-pointer when onClick is provided', () => {
    render(
      <Card onClick={() => {}}>
        <p>Clickable card</p>
      </Card>
    );

    const card = screen.getByText('Clickable card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('cursor-pointer');
  });

  it('handles click events when onClick is provided', () => {
    const handleClick = jest.fn();
    render(
      <Card onClick={handleClick}>
        <p>Clickable card</p>
      </Card>
    );

    const card = screen.getByText('Clickable card').closest('[class*="--card-radius"]');
    fireEvent.click(card!);

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('does not add cursor-pointer when onClick is not provided', () => {
    render(
      <Card>
        <p>Non-clickable card</p>
      </Card>
    );

    const card = screen.getByText('Non-clickable card').closest('[class*="--card-radius"]');
    expect(card).not.toHaveClass('cursor-pointer');
  });

  // WEB-350: `clickable` without onClick is visual only. The card sits inside a
  // link, so making it a focusable "button" too gave it a second, dead tab stop.
  it('keeps a clickable card without onClick out of the tab order', () => {
    render(
      <a href="/somewhere">
        <Card clickable>
          <p>Link card</p>
        </Card>
      </a>
    );

    const card = screen.getByText('Link card').closest('[class*="--card-radius"]');
    expect(card).not.toHaveAttribute('role');
    expect(card).not.toHaveAttribute('tabindex');
    expect(card).toHaveClass('cursor-pointer', 'card-link-target', 'hover-enabled');
    expect(card).not.toHaveClass('card-focusable');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('makes a card with onClick a focusable button', () => {
    const handleClick = jest.fn();
    render(
      <Card clickable onClick={handleClick}>
        <p>Button card</p>
      </Card>
    );

    const card = screen.getByRole('button');
    expect(card).toHaveAttribute('tabindex', '0');
    expect(card).toHaveClass('card-focusable');
    expect(card).not.toHaveClass('card-link-target');

    fireEvent.keyDown(card, { key: 'Enter' });
    fireEvent.keyDown(card, { key: ' ' });
    fireEvent.keyDown(card, { key: 'a' });
    expect(handleClick).toHaveBeenCalledTimes(2);
  });

  it('applies custom className', () => {
    render(
      <Card className="custom-test-class">
        <p>Custom styled card</p>
      </Card>
    );

    const card = screen.getByText('Custom styled card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass('custom-test-class');
  });

  it('combines all props correctly', () => {
    const handleClick = jest.fn();
    render(
      <Card
        variant="bordered"
        padding="lg"
        hover={false}
        clickable={true}
        onClick={handleClick}
        className="test-combined"
      >
        <p>Combined props card</p>
      </Card>
    );

    const card = screen.getByText('Combined props card').closest('[class*="--card-radius"]');
    expect(card).toHaveClass(
      'transition-all',
      'duration-300',
      'w-full',
      'max-w-full',
      'bg-light-panel',
      'dark:bg-dark-panel',
      'border-2',
      'border-light-line',
      'dark:border-dark-text-soft',
      'shadow-lg',
      'p-8',
      'cursor-pointer',
      'test-combined'
    );
    expect(card).not.toHaveClass('hover:shadow-xl', 'hover:-translate-y-1');
  });

  it('filters out empty class names correctly', () => {
    render(
      <Card className="">
        <p>Empty className</p>
      </Card>
    );

    const card = screen.getByText('Empty className').closest('[class*="--card-radius"]');
    expect(card).toBeInTheDocument();
    expect(card?.className).not.toContain('  '); // No double spaces
  });

  it('renders complex children correctly', () => {
    render(
      <Card>
        <div>
          <h2>Card Title</h2>
          <p>Card description</p>
          <button>Card Button</button>
        </div>
      </Card>
    );

    expect(screen.getByText('Card Title')).toBeInTheDocument();
    expect(screen.getByText('Card description')).toBeInTheDocument();
    expect(screen.getByText('Card Button')).toBeInTheDocument();
  });

  it('passes inline styles through, e.g. custom properties a variant reads', () => {
    render(
      <Card variant="spursAccent" style={{ '--team-stripe-top': '#1d4ed8' } as React.CSSProperties}>
        <p>Styled card</p>
      </Card>
    );

    const card = screen.getByText('Styled card').closest('[class*="--card-radius"]') as HTMLElement;
    expect(card.style.getPropertyValue('--team-stripe-top')).toBe('#1d4ed8');
  });
});
