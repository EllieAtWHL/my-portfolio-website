import { useId, useState } from 'react';
import { getTeamColor } from '@/lib/utils/team-colors';
import { Button } from '@/components/Button';
import { useFocusTrap } from '@/hooks/useFocusTrap';

interface ColorPickerProps {
  value: string | null;
  onChange: (color: string | null) => void;
  label?: string;
}

const TAILWIND_COLORS = [
  { name: 'slate', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'gray', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'zinc', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'neutral', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'stone', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'red', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'orange', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'amber', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'yellow', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'lime', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'green', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'emerald', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'teal', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'cyan', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'sky', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'blue', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'indigo', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'violet', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'purple', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'fuchsia', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'pink', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
  { name: 'rose', colors: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] },
];

export function ColorPicker({ value, onChange, label }: ColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useId();
  const containerRef = useFocusTrap<HTMLDivElement>(isOpen, () => setIsOpen(false));

  return (
    <div className="relative">
      {label && (
        <label className="block text-sm font-medium mb-2">
          {label} <span className="text-[var(--spurs-text-soft)]">(optional)</span>
        </label>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="w-10 h-10 rounded-[var(--corner-sm)] border border-[var(--spurs-control-edge)] flex items-center justify-center hover:border-[var(--spurs-text-soft)] transition-colors"
          style={{ backgroundColor: getTeamColor(value || undefined) }}
        >
          {!value && <span className="text-[var(--spurs-text-soft)] text-xs">None</span>}
        </button>
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value || null)}
          placeholder="e.g., blue-500"
          className="flex-1 p-2 bg-[var(--spurs-field-bg)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] text-[var(--spurs-input-text)] text-sm"
        />
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--spurs-scrim)] p-4">
          <div
            ref={containerRef}
            className="bg-[var(--spurs-panel)] border border-[var(--spurs-line)] rounded-[var(--card-radius)] shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <div className="flex justify-between items-center p-4 border-b border-[var(--spurs-line)]">
              <span id={titleId} className="text-lg font-medium spurs-text">
                Select a Color
              </span>
              <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
                ✕
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-1 gap-4">
                {TAILWIND_COLORS.map(({ name, colors }) => (
                  <div key={name}>
                    <div className="text-sm font-medium text-[var(--spurs-text-soft)] mb-2 capitalize">{name}</div>
                    <div className="flex flex-wrap gap-2">
                      {colors.map((shade) => {
                        const colorValue = `${name}-${shade}`;
                        return (
                          <button
                            key={shade}
                            type="button"
                            onClick={() => {
                              onChange(colorValue);
                              setIsOpen(false);
                            }}
                            className="w-10 h-10 rounded-[var(--corner-sm)] border border-[var(--spurs-control-edge)] hover:border-[var(--spurs-text)] transition-colors flex items-center justify-center"
                            style={{ backgroundColor: getTeamColor(colorValue) }}
                            title={colorValue}
                            aria-label={`${name.charAt(0).toUpperCase()}${name.slice(1)} ${shade}`}
                          >
                            <span className="text-xs text-[var(--spurs-dark-opacity-70)]">{shade}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-4 border-t border-[var(--spurs-line)] flex justify-between gap-4">
              <Button
                variant="secondary"
                onClick={() => {
                  onChange(null);
                  setIsOpen(false);
                }}
              >
                Clear Selection
              </Button>
              <Button variant="secondary" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
