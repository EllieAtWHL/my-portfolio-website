'use client';

import { createContext, useContext, useEffect, useState } from 'react';

interface ThemeContextType {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

function setThemeClass(isDark: boolean) {
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.classList.toggle('light', !isDark);
}

export default function ThemeProvider({ children }: ThemeProviderProps) {
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    function getSystemPreference() {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function getStoredTheme() {
      try {
        return localStorage.getItem('theme');
      } catch {
        return null;
      }
    }

    function applyTheme() {
      const stored = getStoredTheme();
      const systemPreference = getSystemPreference();
      const isDark = stored === 'dark' || (!stored && systemPreference);
      setIsDarkMode(isDark);
      // public/theme-script.js normally does this before the first paint, so
      // this is a no-op then. It doesn't run when Next.js serves its bare
      // error shell, which it does for every notFound() thrown while
      // rendering a page (e.g. an unknown match id or /spurs-women/* path,
      // WEB-364): the client then renders the page without the script, so
      // without this the page stayed hidden by html[data-theme-loading]
      // until the CSS safety net revealed it, unthemed, 2s later.
      setThemeClass(isDark);
      document.documentElement.removeAttribute('data-theme-loading');
    }

    applyTheme();

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', applyTheme);

    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, []);

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);

    try {
      localStorage.setItem('theme', newMode ? 'dark' : 'light');
    } catch {
      // Ignore localStorage errors
    }

    setThemeClass(newMode);
  };

  return <ThemeContext.Provider value={{ isDarkMode, toggleDarkMode }}>{children}</ThemeContext.Provider>;
}
