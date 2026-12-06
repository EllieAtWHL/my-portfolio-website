'use client';

import type { KeyboardEvent } from 'react';

interface Tab<T extends string> {
  id: T;
  label: string;
}

interface TabNavigationProps<T extends string> {
  tabs: readonly Tab<T>[];
  activeTab: T;
  onSelect: (id: T) => void;
  /** Prefix for the tab and panel ids: tab `${idPrefix}-tab-${id}` controls panel `${idPrefix}-panel-${id}`. */
  idPrefix: string;
  label: string;
  /** Set when one panel is swapped in place (Experience) rather than one panel per tab (Projects). */
  sharedPanelId?: string;
}

/**
 * The Experience-style tab buttons, shared by /experience and /projects.
 * Styles: `.tab-navigation` in main-theme.css. Follows the ARIA tabs pattern:
 * only the active tab is a Tab stop, and Arrow keys, Home and End move between
 * tabs (selecting as they go).
 */
export function TabNavigation<T extends string>({
  tabs,
  activeTab,
  onSelect,
  idPrefix,
  label,
  sharedPanelId,
}: TabNavigationProps<T>) {
  const tabId = (id: T) => `${idPrefix}-tab-${id}`;

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const current = tabs.findIndex((tab) => tab.id === activeTab);
    const last = tabs.length - 1;
    const next = {
      ArrowRight: current === last ? 0 : current + 1,
      ArrowDown: current === last ? 0 : current + 1,
      ArrowLeft: current === 0 ? last : current - 1,
      ArrowUp: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(tabs[next].id);
    document.getElementById(tabId(tabs[next].id))?.focus();
  };

  return (
    <div className="tab-navigation" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={tabId(tab.id)}
          className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onSelect(tab.id)}
          onKeyDown={handleKeyDown}
          aria-selected={activeTab === tab.id}
          aria-controls={sharedPanelId ?? `${idPrefix}-panel-${tab.id}`}
          tabIndex={activeTab === tab.id ? 0 : -1}
          role="tab"
          type="button"
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
