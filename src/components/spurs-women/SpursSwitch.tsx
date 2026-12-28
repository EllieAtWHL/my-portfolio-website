import { cn } from '@/lib/utils';

interface SpursSwitchProps {
  checked: boolean;
  /** Leave out to render the switch disabled: only the prerendered fallback
      does, for the moment before hydration, so it isn't dimmed (that would
      flash on every load). */
  onChange?: (checked: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

// An on/off switch: a real checkbox with role="switch", so it's keyboard
// operable (Space) and announced as a switch with its state, without being a
// raw <button>. The track and knob are drawn in spurs-theme.css (.spurs-switch).
export default function SpursSwitch({ checked, onChange, children, className }: SpursSwitchProps) {
  return (
    <label className={cn('spurs-switch', className)}>
      <input
        type="checkbox"
        role="switch"
        className="spurs-switch-input"
        checked={checked}
        disabled={!onChange}
        onChange={onChange ? (event) => onChange(event.target.checked) : undefined}
      />
      <span className="spurs-switch-track" aria-hidden="true" />
      <span>{children}</span>
    </label>
  );
}
