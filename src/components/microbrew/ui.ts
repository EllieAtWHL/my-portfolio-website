// Class names shared by Microbrew's screen components.

// Every button in the game is at least 44px each way (the usual touch-target
// guidance) on phones and tablets, and on any touch screen. Desktop keeps the
// denser small buttons.
export const touchTargetsClassName =
  'max-md:[&_button]:min-h-11 max-md:[&_button]:min-w-11 pointer-coarse:[&_button]:min-h-11 pointer-coarse:[&_button]:min-w-11';

// The site's flat panel (Card's surface): white or --dark-panel, a 1px line, card corners.
export const panelClassName =
  'rounded-[var(--card-radius)] border border-light-line dark:border-dark-line bg-light-panel dark:bg-dark-panel p-4 text-left';

export const mutedClassName = 'text-sm text-light-text-soft dark:text-dark-text-soft';

// A soft see-through tint of the brand colour, like a secondary button: marks
// what's yours to play with right now (your Copper, your turn's job spaces).
// A chosen card: an outline in the focus colour, since a tint would hide the card's face.
export const selectedCardClassName =
  'outline outline-4 outline-offset-2 outline-[var(--brand-primary-dark)] dark:outline-[var(--dark-highlight)]';

// Cards laid out at their own size: 2 across on a phone, more as space allows.
export const cardGridClassName = 'grid gap-3 grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] list-none';

export const activeTintClassName = 'bg-[var(--brand-opacity-10)] dark:bg-[var(--accent-bright-opacity-15)]';
