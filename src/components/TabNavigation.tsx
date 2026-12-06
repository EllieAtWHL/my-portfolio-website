'use client';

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

/** The Experience-style tab buttons, shared by /experience and /projects. Styles: `.tab-navigation` in main-theme.css. */
export function TabNavigation<T extends string>({ tabs, activeTab, onSelect, idPrefix, label, sharedPanelId }: TabNavigationProps<T>) {
  return (
    <div className="tab-navigation" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`${idPrefix}-tab-${tab.id}`}
          className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onSelect(tab.id)}
          aria-selected={activeTab === tab.id}
          aria-controls={sharedPanelId ?? `${idPrefix}-panel-${tab.id}`}
          role="tab"
          type="button"
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
