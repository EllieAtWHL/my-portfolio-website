interface MenuToggleProps {
  isOpen: boolean;
  onToggle: () => void;
  /** The id of the nav it shows and hides. */
  controls: string;
}

/**
 * The navbar's hamburger toggle, shared by the main site's and Spurs Women's
 * headers. A raw <button>, not Button: its three bars are drawn by the
 * .toggle-button rules in globals.css (reference/BUTTONS.md).
 */
export function MenuToggle({ isOpen, onToggle, controls }: MenuToggleProps) {
  return (
    <button
      type="button"
      className="toggle-button"
      onClick={onToggle}
      aria-label="Toggle menu"
      aria-expanded={isOpen}
      aria-controls={controls}
    >
      <span className="bar"></span>
      <span className="bar"></span>
      <span className="bar"></span>
    </button>
  );
}
