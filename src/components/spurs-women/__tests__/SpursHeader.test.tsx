import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import SpursHeader from '../SpursHeader';

jest.mock('next/link', () => {
  return function MockLink({
    children,
    href,
    onClick,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
    onClick?: () => void;
  }) {
    return (
      <a href={href} onClick={onClick} {...rest}>
        {children}
      </a>
    );
  };
});

jest.mock('next/image', () => {
  return function MockImage({ src, alt }: { src: string; alt: string }) {
    // This is the next/image mock itself, so it has to render a plain img.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  };
});

const mockPathname = jest.fn(() => '/spurs-women/seasons');
jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname(),
}));

describe('SpursHeader', () => {
  beforeEach(() => {
    mockPathname.mockReturnValue('/spurs-women/seasons');
  });

  it('marks the current section, and not Home, with aria-current', () => {
    render(<SpursHeader />);

    expect(screen.getByText('Seasons').closest('a')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Home').closest('a')).not.toHaveAttribute('aria-current');
  });

  it('keeps a section marked on its detail pages', () => {
    mockPathname.mockReturnValue('/spurs-women/players/123');
    render(<SpursHeader />);

    expect(screen.getByText('Players').closest('a')).toHaveAttribute('aria-current', 'page');
  });

  it('marks Home only on the Spurs Women home page', () => {
    mockPathname.mockReturnValue('/spurs-women');
    render(<SpursHeader />);

    expect(screen.getByText('Home').closest('a')).toHaveAttribute('aria-current', 'page');
  });

  it('opens and closes the menu from a real toggle button', () => {
    render(<SpursHeader />);

    const toggle = screen.getByRole('button', { name: 'Toggle menu' });
    const nav = screen.getByRole('navigation');
    expect(toggle.tagName).toBe('BUTTON');

    fireEvent.click(toggle);
    expect(nav).toHaveClass('active');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByText('Matches'));
    expect(nav).not.toHaveClass('active');
  });
});
