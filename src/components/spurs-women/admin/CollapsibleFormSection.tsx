interface CollapsibleFormSectionProps {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  controlsId: string;
  children: React.ReactNode;
}

export function CollapsibleFormSection({ title, isOpen, onToggle, controlsId, children }: CollapsibleFormSectionProps) {
  return (
    <div className="border border-[var(--spurs-line)] rounded-[var(--card-radius)] overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="spurs-inset-focus w-full px-4 py-3 bg-[var(--spurs-bg)] hover:bg-[var(--spurs-opacity-15)] flex items-center justify-between transition-colors"
        aria-expanded={isOpen}
        aria-controls={controlsId}
      >
        <span className="font-medium text-[var(--spurs-text)]">{title}</span>
        <span className="text-[var(--spurs-text-soft)] transform transition-transform">{isOpen ? '▼' : '▶'}</span>
      </button>

      {isOpen && (
        <div id={controlsId} className="p-4 space-y-4 ">
          {children}
        </div>
      )}
    </div>
  );
}
