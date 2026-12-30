'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import type { TokenType } from '@/lib/microbrew/data';
import {
  getNeighbours,
  sameSlot,
  slotHeight,
  type Copper as CopperState,
  type CopperSlot,
  type CopperToken,
} from '@/lib/microbrew/copper';
import { cn } from '@/lib/utils';

// The Copper board: staggered columns of hexagonal tokens joined by the
// diagonal lines tokens may swap along (see src/lib/microbrew/copper.ts).
// Lines are drawn in an SVG underneath; tokens are absolutely positioned
// buttons on top so they keep native button/keyboard behaviour.
//
// Keyboard (WEB-186): the board is one Tab stop. The arrow keys move between
// tokens (up and down a column, left and right to the nearest token in the
// next column), Enter or Space picks, and Escape calls onEscape. Slots that
// can't be picked are aria-disabled rather than disabled, so they stay
// focusable: mid-Brew the moving token itself can't be clicked, and a
// disabled button would drop the keyboard focus as soon as it moved.

const HEX_WIDTH = 48;
const HEX_HEIGHT = 42; // ~ width * sqrt(3)/2: a flat-topped regular hexagon
const COLUMN_SPACING = 60;
const HEIGHT_UNIT = 28; // vertical distance per unit of slotHeight (half a slot)
// A token's tap target: the hex plus a 1px margin above and below, so it meets
// the 44px touch guidance. Slots in a column are 56px apart, so targets never overlap.
const HIT_HEIGHT = 44;

// Flat-topped hexagon, matching the printed tokens.
const HEX_POINTS = '12,1 36,1 47,21 36,41 12,41 1,21';

// The printed tokens' colours, from the --microbrew-* variables (variables.css).
const TOKEN_FILL: Record<TokenType, string> = {
  yellow: 'fill-[var(--microbrew-malt-light)] stroke-[var(--microbrew-malt-light-edge)]',
  orange: 'fill-[var(--microbrew-malt-medium)] stroke-[var(--microbrew-malt-medium-edge)]',
  brown: 'fill-[var(--microbrew-malt-dark)] stroke-[var(--microbrew-malt-dark-edge)]',
  hops: 'fill-[var(--microbrew-hops)] stroke-[var(--microbrew-hops-edge)]',
};

const TOKEN_LETTER_FILL: Record<TokenType, string> = {
  yellow: 'fill-[var(--microbrew-malt-light-on)]',
  orange: 'fill-[var(--microbrew-malt-medium-on)]',
  brown: 'fill-[var(--microbrew-malt-dark-on)]',
  hops: 'fill-[var(--microbrew-hops-on)]',
};

// The board's lines and empty slots, and the picked token and its targets:
// soft text for the board, and the active-state colour (brand green, pearl in
// dark mode) for the pick, as everywhere else on the site.
const BOARD_STROKE = 'stroke-light-text-soft dark:stroke-dark-text-soft';
const ACTIVE_STROKE = 'stroke-brand-dark dark:stroke-dark-highlight';

// A letter on each token so they don't rely on colour alone.
const TOKEN_LETTER: Record<TokenType, string> = { yellow: 'Y', orange: 'O', brown: 'B', hops: 'H' };

export const TOKEN_LABELS: Record<TokenType, string> = {
  yellow: 'light malt',
  orange: 'medium malt',
  brown: 'dark malt',
  hops: 'hops',
};

const tokenLabel = (token: CopperToken) => (token ? TOKEN_LABELS[token] : 'empty');

/** A small hexagon for token lists on cards (recipes, customers). */
export function TokenChip({ token, className }: { token: TokenType; className?: string }) {
  return (
    <svg
      role="img"
      aria-label={TOKEN_LABELS[token]}
      viewBox="0 0 48 42"
      className={cn('inline-block w-4 h-3.5', className)}
    >
      <title>{TOKEN_LABELS[token]}</title>
      <polygon points={HEX_POINTS} strokeWidth={4} className={TOKEN_FILL[token]} />
    </svg>
  );
}

function HexToken({ token, selected, target }: { token: CopperToken; selected: boolean; target: boolean }) {
  return (
    <svg viewBox="0 0 48 42" width={HEX_WIDTH} height={HEX_HEIGHT} aria-hidden="true" className="overflow-visible">
      {token ? (
        <>
          <polygon points={HEX_POINTS} strokeWidth={3} className={TOKEN_FILL[token]} />
          <text
            x="24"
            y="22"
            textAnchor="middle"
            dominantBaseline="central"
            className={cn('text-sm font-bold select-none', TOKEN_LETTER_FILL[token])}
          >
            {TOKEN_LETTER[token]}
          </text>
        </>
      ) : (
        <polygon
          points={HEX_POINTS}
          strokeWidth={2}
          strokeDasharray="4 3"
          className={cn('fill-transparent', BOARD_STROKE)}
        />
      )}
      {selected && (
        <polygon
          points={HEX_POINTS}
          strokeWidth={4}
          className={cn('fill-transparent', ACTIVE_STROKE)}
          transform="scale(1.12) translate(-2.6 -2.2)"
        />
      )}
      {target && (
        <polygon
          points={HEX_POINTS}
          strokeWidth={3}
          strokeDasharray="6 4"
          className={cn('fill-transparent motion-safe:animate-pulse', ACTIVE_STROKE)}
          transform="scale(1.12) translate(-2.6 -2.2)"
        />
      )}
    </svg>
  );
}

interface CopperProps {
  copper: CopperState;
  label: string;
  /** When provided, each slot is a button; `isSlotEnabled` decides which are clickable. */
  onSlotClick?: (slot: CopperSlot) => void;
  isSlotEnabled?: (slot: CopperSlot) => boolean;
  /** The token currently picked (e.g. the one being brewed). */
  selectedSlot?: CopperSlot | null;
  /** Legal destinations for the selected token, highlighted on the board. */
  targetSlots?: CopperSlot[];
  /** Escape pressed on the board, e.g. to drop a pick. */
  onEscape?: () => void;
}

const slotKey = (slot: CopperSlot) => `${slot.column}-${slot.slot}`;

/** The slot an arrow key moves to from `from`, or null at the edge of the board. */
export function slotInDirection(copper: CopperState, from: CopperSlot, key: string): CopperSlot | null {
  const { column, slot } = from;
  if (key === 'ArrowUp') return slot + 1 < copper[column].length ? { column, slot: slot + 1 } : null;
  if (key === 'ArrowDown') return slot > 0 ? { column, slot: slot - 1 } : null;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
  const next = column + (key === 'ArrowRight' ? 1 : -1);
  if (next < 0 || next >= copper.length || copper[next].length === 0) return null;
  // The nearest slot by height; between two equally near (the two diagonal
  // neighbours), the upper one.
  let best: CopperSlot | null = null;
  for (let s = 0; s < copper[next].length; s++) {
    const candidate = { column: next, slot: s };
    const distance = Math.abs(slotHeight(candidate) - slotHeight(from));
    if (!best || distance <= Math.abs(slotHeight(best) - slotHeight(from))) best = candidate;
  }
  return best;
}

export function Copper({
  copper,
  label,
  onSlotClick,
  isSlotEnabled,
  selectedSlot,
  targetSlots = [],
  onEscape,
}: CopperProps) {
  const hintId = useId();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  // The roving Tab stop: the last slot focused, else the picked token, a
  // target, or the first slot that can be picked.
  const [active, setActive] = useState<CopperSlot | null>(null);
  const slots: CopperSlot[] = copper.flatMap((column, c) => column.map((_, s) => ({ column: c, slot: s })));
  const maxHeight = Math.max(...slots.map(slotHeight));
  const centre = (slot: CopperSlot) => ({
    x: slot.column * COLUMN_SPACING + HEX_WIDTH / 2,
    y: (maxHeight - slotHeight(slot)) * HEIGHT_UNIT + HEX_HEIGHT / 2,
  });
  const width = (copper.length - 1) * COLUMN_SPACING + HEX_WIDTH;
  const height = maxHeight * HEIGHT_UNIT + HEX_HEIGHT;

  // Each line once: only draw to neighbours in the column to the right.
  const lines = slots.flatMap((from) =>
    getNeighbours(copper, from)
      .filter((to) => to.column > from.column)
      .map((to) => ({ from: centre(from), to: centre(to), key: `${from.column}-${from.slot}-${to.column}-${to.slot}` }))
  );

  const enabledSlot = (slot: CopperSlot) => (isSlotEnabled ? isSlotEnabled(slot) : true);
  const inBoard = (slot: CopperSlot | null | undefined): slot is CopperSlot =>
    !!slot && slot.column < copper.length && slot.slot < copper[slot.column].length;
  const tabStop = [active, selectedSlot, targetSlots[0], slots.find(enabledSlot), slots[0]].find(inBoard) ?? null;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, slot: CopperSlot) => {
    if (event.key === 'Escape' && onEscape) {
      event.preventDefault();
      onEscape();
      return;
    }
    const next = slotInDirection(copper, slot, event.key);
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    if (!next) return;
    setActive(next);
    buttons.current.get(slotKey(next))?.focus();
  };

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={onSlotClick ? hintId : undefined}
      className="relative mx-auto"
      style={{ width, height }}
    >
      {onSlotClick && (
        <p id={hintId} className="sr-only">
          Use the arrow keys to move between tokens, and Enter to pick one.
        </p>
      )}
      <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
        {lines.map(({ from, to, key }) => (
          <line
            key={key}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            strokeWidth={3}
            strokeLinecap="round"
            className={BOARD_STROKE}
          />
        ))}
      </svg>
      {slots.map((slot) => {
        const token = copper[slot.column][slot.slot];
        const { x, y } = centre(slot);
        const selected = !!selectedSlot && sameSlot(selectedSlot, slot);
        const target = targetSlots.some((t) => sameSlot(t, slot));
        const place = `Column ${slot.column + 1}, slot ${slot.slot + 1} from the bottom: ${tokenLabel(token)}`;
        // The highlight, in words: screen readers can't see the dashed outline.
        const description = target && selectedSlot ? `Swap here: ${place}` : place;
        const position = { left: x - HEX_WIDTH / 2, top: y - HEX_HEIGHT / 2, width: HEX_WIDTH, height: HEX_HEIGHT };
        const key = slotKey(slot);

        if (!onSlotClick) {
          return (
            <span key={key} role="img" aria-label={description} className="absolute" style={position}>
              <HexToken token={token} selected={selected} target={target} />
            </span>
          );
        }
        const enabled = enabledSlot(slot);
        return (
          <button
            key={key}
            ref={(element) => {
              if (element) buttons.current.set(key, element);
              else buttons.current.delete(key);
            }}
            type="button"
            aria-label={description}
            aria-pressed={selected}
            aria-disabled={!enabled}
            tabIndex={tabStop && sameSlot(tabStop, slot) ? 0 : -1}
            onClick={() => enabled && onSlotClick(slot)}
            onFocus={() => setActive(slot)}
            onKeyDown={(event) => onKeyDown(event, slot)}
            className={cn(
              // The site's focus ring: 2px brand green, or 3px pearl with a 3px gap in dark mode.
              'absolute p-0 bg-transparent border-0 rounded-[var(--corner-md)] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark dark:focus-visible:outline-3 dark:focus-visible:outline-offset-3 dark:focus-visible:outline-dark-highlight',
              enabled ? 'cursor-pointer hover:scale-110' : 'cursor-default',
              // While a token is picked, mute everything it can't swap with so the targets stand out
              // (muted tokens may still be clickable, e.g. to change the pick). A filter, not
              // opacity: translucent tokens would let the lines show through.
              selectedSlot && !selected && !target && 'saturate-[.15] brightness-110 dark:brightness-75'
            )}
            style={{ ...position, top: position.top - (HIT_HEIGHT - HEX_HEIGHT) / 2, height: HIT_HEIGHT }}
          >
            <HexToken token={token} selected={selected} target={target} />
          </button>
        );
      })}
    </div>
  );
}
