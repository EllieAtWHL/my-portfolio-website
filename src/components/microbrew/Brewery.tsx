'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { JOB_LABELS, JOB_SUMMARIES, jobOf, spaceLabel, BREWMASTER_NEXT, type SpaceId } from '@/lib/microbrew/brewery';
import { getPlacementBlock, MANAGE_COSTS, MANAGE_LABELS, MANAGE_OPTIONS, type GameState } from '@/lib/microbrew/game';
import { cn } from '@/lib/utils';
import { JobIcon } from './art';
import { panelClassName } from './ui';

// The shared Brewery, laid out like the printed 2-player Brewery card
// (WEB-391): a striped brewing floor (Mash, the two Brews, Bottle, Flush), the
// Break room with Advertise below it, the Manage office with its price list,
// and Serve. Arrows show the Brewmaster's path. While the current player is
// placing, each space is a button; the ones they can't use say why.

interface BreweryProps {
  game: GameState;
  /** Omitted when nobody is placing a brewer: the spaces are then read-only. */
  onPlace?: (space: SpaceId) => void;
}

// Where each room sits on the card (row / column / row end / column end).
const FLOOR_AREA = '[grid-area:1/1/3/3]';
const OFFICE_AREA = '[grid-area:3/1/4/3]';
const SPACE_AREAS: Record<SpaceId, string> = {
  mash: '[grid-area:1/1]',
  'brew-1': '[grid-area:1/2]',
  'brew-2': '[grid-area:1/2]',
  break: '[grid-area:1/3]',
  bottle: '[grid-area:2/1]',
  flush: '[grid-area:2/2]',
  advertise: '[grid-area:2/3]',
  manage: OFFICE_AREA,
  serve: '[grid-area:3/3]',
};

const wall = 'border-4 border-[var(--microbrew-wall)]';
const roomClassName = cn(wall, 'bg-[var(--microbrew-room)]');
// The brewing floor's diagonal stripes.
const floorClassName = cn(
  wall,
  'bg-[repeating-linear-gradient(135deg,var(--microbrew-floor)_0_14px,var(--microbrew-floor-stripe)_14px_28px)]'
);

type Point = { x: number; y: number };

/** Where the line from the centre of `rect` towards `to` leaves it. */
function exitPoint(rect: DOMRect, to: Point, origin: DOMRect): Point {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = to.x + origin.left - cx;
  const dy = to.y + origin.top - cy;
  const scale = Math.min(
    dx === 0 ? Infinity : rect.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : rect.height / 2 / Math.abs(dy)
  );
  return { x: cx + dx * scale - origin.left, y: cy + dy * scale - origin.top };
}

const PATH = ['manage', 'flush', 'advertise'] as const;

/** Measures the Brewmaster's spaces so the arrows between them can be drawn in pixels (no stretching). */
function useBrewmasterArrows() {
  const board = useRef<HTMLDivElement>(null);
  const spaces = useRef<Partial<Record<SpaceId, HTMLElement | null>>>({});
  const [arrows, setArrows] = useState<{ from: Point; to: Point }[]>([]);

  useLayoutEffect(() => {
    const element = board.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const origin = element.getBoundingClientRect();
      const next = PATH.flatMap((space) => {
        const from = spaces.current[space]?.getBoundingClientRect();
        const to = spaces.current[BREWMASTER_NEXT[space]]?.getBoundingClientRect();
        if (!from || !to) return [];
        const centre = (r: DOMRect): Point => ({
          x: r.left + r.width / 2 - origin.left,
          y: r.top + r.height / 2 - origin.top,
        });
        return [{ from: exitPoint(from, centre(to), origin), to: exitPoint(to, centre(from), origin) }];
      });
      setArrows(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    // The board, plus each Brewmaster space: a tile can move or resize inside a board that stays the same size.
    observer.observe(element);
    for (const space of PATH) {
      const tile = spaces.current[space];
      if (tile) observer.observe(tile);
    }
    return () => observer.disconnect();
  }, []);

  const register = (space: SpaceId) => (el: HTMLElement | null) => {
    spaces.current[space] = el;
  };
  return { board, register, arrows };
}

export function Brewery({ game, onPlace }: BreweryProps) {
  const placing = !!onPlace && game.step?.type === 'place';
  const { board, register, arrows } = useBrewmasterArrows();

  const renderSpace = (id: SpaceId) => {
    const job = jobOf(id);
    const occupant = game.board.spaces[id];
    const occupantName = occupant === null ? null : game.players[occupant].name;
    const brewmaster = game.board.brewmaster === id;
    const block = placing ? getPlacementBlock(game, id) : null;
    const detail = [occupantName ? `${occupantName}'s brewer` : 'Empty', brewmaster ? 'Brewmaster' : null]
      .filter(Boolean)
      .join(' · ');
    const label = `${spaceLabel(id)}: ${detail}${placing && block ? `. ${block}` : ''}`;
    const content = (
      <>
        <span className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
          <JobIcon job={job} className="w-7 h-7 sm:w-9 sm:h-9" />
          <span className="text-sm sm:text-base font-semibold">{JOB_LABELS[job]}</span>
        </span>
        <span className="hidden sm:block text-xs font-normal opacity-90">{JOB_SUMMARIES[job]}</span>
        <span className="flex flex-wrap gap-1 text-xs">
          <span
            className={cn(
              'rounded-full px-2 py-0.5 font-medium whitespace-nowrap',
              occupantName
                ? 'bg-[var(--microbrew-customer-face)] text-[var(--microbrew-customer-face-on)]'
                : 'border border-current opacity-80'
            )}
          >
            {occupantName ?? 'Empty'}
          </span>
          {brewmaster && (
            <span className="rounded-full px-2 py-0.5 font-medium whitespace-nowrap bg-[var(--microbrew-beer-light)] text-[var(--microbrew-beer-light-on)]">
              Brewmaster
            </span>
          )}
        </span>
        {placing && block && <span className="block text-xs font-normal">{block}</span>}
      </>
    );
    return (
      <div key={id} ref={register(id)} className="min-w-0">
        {placing ? (
          <Button
            variant="secondary"
            fullWidth
            disabled={!!block}
            aria-label={label}
            title={JOB_SUMMARIES[job]}
            onClick={() => onPlace(id)}
            // A solid panel surface, so the button reads the same on the dark floor in either mode.
            className="h-full min-h-11 !text-left !items-start !justify-start flex-col gap-1 !px-2 [overflow-wrap:break-word] hyphens-auto bg-light-panel dark:bg-dark-panel"
          >
            {content}
          </Button>
        ) : (
          <div role="group" aria-label={label} className="flex h-full flex-col gap-1 p-1">
            {content}
          </div>
        )}
      </div>
    );
  };

  const cell = 'relative z-10 p-2 min-w-0';

  return (
    <section aria-labelledby="microbrew-brewery-heading" className={cn(panelClassName, 'space-y-3')}>
      <h3 id="microbrew-brewery-heading" className="text-lg font-semibold">
        Brewery
      </h3>
      <div
        ref={board}
        className="relative grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)] rounded-[var(--corner-lg)] bg-[var(--microbrew-wall)] p-1 text-sm text-[var(--microbrew-floor-on)]"
      >
        {/* The rooms, drawn behind the spaces. */}
        <div aria-hidden="true" className={cn(FLOOR_AREA, floorClassName)} />
        <div aria-hidden="true" className={cn(OFFICE_AREA, roomClassName)} />
        <div aria-hidden="true" className={cn(SPACE_AREAS.break, roomClassName)} />
        <div aria-hidden="true" className={cn(SPACE_AREAS.advertise, roomClassName)} />
        <div aria-hidden="true" className={cn(SPACE_AREAS.serve, roomClassName)} />

        <div className={cn(cell, SPACE_AREAS.mash)}>{renderSpace('mash')}</div>
        <div className={cn(cell, SPACE_AREAS['brew-1'], 'flex flex-col gap-2')}>
          {renderSpace('brew-1')}
          {renderSpace('brew-2')}
        </div>
        <div className={cn(cell, SPACE_AREAS.break)}>{renderSpace('break')}</div>
        <div className={cn(cell, SPACE_AREAS.bottle)}>{renderSpace('bottle')}</div>
        <div className={cn(cell, SPACE_AREAS.flush)}>{renderSpace('flush')}</div>
        <div className={cn(cell, SPACE_AREAS.advertise)}>{renderSpace('advertise')}</div>
        <div className={cn(cell, OFFICE_AREA, 'grid grid-cols-2 gap-2 items-start')}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-2 text-xs" aria-label="Manage prices">
            {MANAGE_OPTIONS.map((option) => (
              <div key={option} className="contents">
                <dt className="font-semibold">${MANAGE_COSTS[option]}</dt>
                <dd>{MANAGE_LABELS[option]}</dd>
              </div>
            ))}
          </dl>
          {renderSpace('manage')}
        </div>
        <div className={cn(cell, SPACE_AREAS.serve)}>{renderSpace('serve')}</div>

        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible">
          <defs>
            <marker
              id="microbrew-path-head"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path d="M0 0 10 5 0 10z" className="fill-[var(--microbrew-beer-light)]" />
            </marker>
          </defs>
          {arrows.map(({ from, to }, i) => (
            <line
              key={i}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              strokeWidth={3}
              strokeDasharray="6 4"
              markerEnd="url(#microbrew-path-head)"
              className="stroke-[var(--microbrew-beer-light)]"
            />
          ))}
        </svg>
      </div>
      <p className="text-sm">
        The Brewmaster is on {JOB_LABELS[game.board.brewmaster]}. In each Rest phase it moves along its path: Manage,
        then Flush, then Advertise, then back to Manage.
      </p>
    </section>
  );
}
