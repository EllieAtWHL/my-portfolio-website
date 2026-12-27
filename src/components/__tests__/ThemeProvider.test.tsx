import { act, render, screen } from '@testing-library/react';
import ThemeProvider, { useTheme } from '../ThemeProvider';

function mockSystemDark(isDark: boolean) {
  window.matchMedia = jest.fn().mockImplementation(() => ({
    matches: isDark,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

function Toggle() {
  const { isDarkMode, toggleDarkMode } = useTheme();
  return <button onClick={toggleDarkMode}>{isDarkMode ? 'dark' : 'light'}</button>;
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    // As the root layout serves it, before public/theme-script.js runs.
    document.documentElement.setAttribute('data-theme-loading', 'true');
  });

  // Next.js's error shell (every notFound() render) skips theme-script.js,
  // so the provider has to apply the theme and reveal the page itself (WEB-364).
  it('applies the stored theme and reveals the page when theme-script.js did not run', () => {
    mockSystemDark(false);
    localStorage.setItem('theme', 'dark');
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>
    );

    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement).not.toHaveClass('light');
    expect(document.documentElement).not.toHaveAttribute('data-theme-loading');
    expect(screen.getByRole('button')).toHaveTextContent('dark');
  });

  it('falls back to the system preference when nothing is stored', () => {
    mockSystemDark(false);
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>
    );

    expect(document.documentElement).toHaveClass('light');
    expect(document.documentElement).not.toHaveAttribute('data-theme-loading');
  });

  it('toggling switches the class and stores the choice', () => {
    mockSystemDark(false);
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>
    );

    act(() => screen.getByRole('button').click());

    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement).not.toHaveClass('light');
    expect(localStorage.getItem('theme')).toBe('dark');
  });
});
