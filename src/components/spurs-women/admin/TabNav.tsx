interface Tab<K extends string> {
  key: K;
  label: string;
  /** Id of the element this tab controls - when provided, wires aria-controls
   * to it. Omit when the tab's content isn't a single addressable element
   * (e.g. admin's top-level tabs, whose content is scattered across several
   * separately-conditional blocks rather than one panel). */
  panelId?: string;
}

interface TabNavProps<K extends string> {
  tabs: Tab<K>[];
  activeKey: K;
  onChange: (key: K) => void;
  className?: string;
}

export function TabNav<K extends string>({
  tabs,
  activeKey,
  onChange,
  className = 'flex flex-wrap gap-2',
}: TabNavProps<K>) {
  return (
    <div className={className} role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey;
        return (
          <button
            key={tab.key}
            id={`tab-${tab.key}`}
            role="tab"
            aria-selected={isActive}
            aria-controls={tab.panelId}
            onClick={() => onChange(tab.key)}
            // Styled in spurs-theme.css (.spurs-tab), like the main site's tabs.
            className={isActive ? 'spurs-tab is-active' : 'spurs-tab'}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
