'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Whether a CSS media query matches, kept up to date as it changes. False on
 * the server and on the first client render (so hydration matches), and
 * wherever `matchMedia` doesn't exist.
 *
 * For layout that has to change the DOM order, not just how it looks, so
 * keyboard and screen-reader order follow what's on screen (CSS `order`
 * doesn't do that).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = typeof window === 'undefined' ? undefined : window.matchMedia?.(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
    () => false
  );
}
