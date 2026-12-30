// Class names shared by Microbrew's screen components.

// The site's flat panel (Card's surface): white or --dark-panel, a 1px line, card corners.
export const panelClassName =
  'rounded-[var(--card-radius)] border border-light-line dark:border-dark-line bg-light-panel dark:bg-dark-panel p-4 text-left';

export const mutedClassName = 'text-sm text-light-text-soft dark:text-dark-text-soft';

// A soft see-through tint of the brand colour, like a secondary button: marks
// what's yours to play with right now (your Copper, your turn's job spaces).
export const activeTintClassName = 'bg-[var(--brand-opacity-10)] dark:bg-[var(--accent-bright-opacity-15)]';
