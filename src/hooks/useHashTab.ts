'use client';

import { useEffect, useState } from 'react';

/**
 * Tab state that is linkable by URL hash (/experience#awards, /projects#games).
 *
 * The hash is read after mount, since the server render has no hash - so on a
 * hard load of a deep link the default tab shows for a moment first (accepted:
 * the default tab's content is also what crawlers and no-JS readers get).
 * `hashchange` covers typed URLs and plain <a href="#...">; a Next <Link> to
 * another tab from the *same* page would use pushState, which fires no event -
 * nothing links that way today.
 */
export function useHashTab<T extends string>(ids: readonly T[], defaultId: T) {
  const [activeTab, setActiveTab] = useState<T>(defaultId);

  useEffect(() => {
    const showTabFromHash = () => {
      const id = window.location.hash.slice(1);
      // No (or an unknown) hash means the default tab, e.g. after the hash is deleted from the URL bar.
      setActiveTab((ids as readonly string[]).includes(id) ? (id as T) : defaultId);
    };
    showTabFromHash();
    window.addEventListener('hashchange', showTabFromHash);
    return () => window.removeEventListener('hashchange', showTabFromHash);
    // ids and defaultId are constants at every call site; re-subscribing on a
    // new array identity would be harmless but pointless.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectTab = (id: T) => {
    setActiveTab(id);
    // replaceState, not location.hash: no extra history entry per tab click, and no scroll jump.
    window.history.replaceState(null, '', `#${id}`);
  };

  return [activeTab, selectTab] as const;
}
