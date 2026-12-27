'use client';

interface DeckProps {
  type: 'royal' | 'tavern' | 'player';
  count: number;
  className?: string;
}

const DECK_LABEL: Record<DeckProps['type'], string> = {
  royal: 'Royal deck',
  tavern: 'Tavern draw pile',
  player: 'Player deck',
};

// A single traditional diamond-lattice card back, shared by every deck type -
// Regicide is played with one physical 52-card deck split into royals and
// tavern, so the backs should look identical rather than colour-coded per
// pile. In the site's own colours rather than a generic red/blue
// Bicycle-style back, following its theme like the navbar (WEB-359): the
// brand green with pale lines in light mode, the forest panel with leaf lines
// in dark mode. The colours are set as --deck-* properties on the wrapper
// (DECK_THEME) so every layer below switches with the mode.
const DECK_THEME =
  '[--deck-back:var(--brand-primary-dark)] [--deck-line:var(--bg-light-1-opacity-30)] [--deck-edge:var(--brand-primary-darker)] [--deck-frame:var(--bg-light-1-opacity-50)] [--deck-badge:var(--brand-primary-darker)] [--deck-count:var(--bg-light-1)] ' +
  'dark:[--deck-back:var(--dark-panel)] dark:[--deck-line:var(--accent-bright-opacity-25)] dark:[--deck-edge:var(--dark-accent)] dark:[--deck-frame:var(--dark-line)] dark:[--deck-badge:var(--dark-bg-1)] dark:[--deck-count:var(--dark-accent)]';

const LATTICE_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--deck-back)',
  backgroundImage: `
    repeating-linear-gradient(45deg, transparent, transparent 7px, var(--deck-line) 7px, var(--deck-line) 8px),
    repeating-linear-gradient(-45deg, transparent, transparent 7px, var(--deck-line) 7px, var(--deck-line) 8px)
  `,
};

export function Deck({ type, count, className = '' }: DeckProps) {
  return (
    <div className={`relative ${DECK_THEME} ${className}`}>
      {/* Card Stack - scaled up slightly (not hover-gated, since decks aren't
          clickable) so the offset shadow layers behind the main card read
          clearly as "a stack of many cards" at rest. */}
      <div className="relative transform scale-105">
        {/* Shadow cards for depth effect */}
        {[1, 2].map((offset) => (
          <div
            key={offset}
            className="absolute w-28 h-40 rounded-[var(--card-radius)] border-2 border-[var(--deck-edge)] transform transition-transform duration-200"
            style={{
              ...LATTICE_STYLE,
              top: `${offset * 2}px`,
              left: `${offset * 2}px`,
              zIndex: -offset,
            }}
          />
        ))}

        {/* Main deck card */}
        <div
          role="img"
          aria-label={`${DECK_LABEL[type]}, ${count} cards remaining`}
          className="relative w-28 h-40 rounded-[var(--card-radius)] border-2 border-[var(--deck-edge)] flex items-center justify-center cursor-default overflow-hidden"
          style={LATTICE_STYLE}
        >
          {/* Inner frame - the double-border look of a traditional card back */}
          <div className="absolute inset-1.5 rounded-[var(--corner-sm)] border border-[var(--deck-frame)] pointer-events-none" />

          {/* Card Count */}
          <div className="relative bg-[var(--deck-badge)] rounded-full px-2.5 py-1 border border-[var(--deck-frame)]">
            <span className="text-[var(--deck-count)] text-sm font-bold">{count}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
