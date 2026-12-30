'use client';

import { Button } from '@/components/Button';
import { JOB_LABELS, JOB_SPACES, JOB_SUMMARIES, type SpaceId } from '@/lib/microbrew/brewery';
import { getPlacementBlock, type GameState } from '@/lib/microbrew/game';
import { cn } from '@/lib/utils';
import { activeTintClassName, mutedClassName, panelClassName } from './ui';

// The shared Brewery: one tile per job space (Brew has two), showing whose
// brewer is there and the Brewmaster. While the current player is placing,
// each tile they can use is a button; the others say why they can't.

interface BreweryProps {
  game: GameState;
  /** Omitted when nobody is placing a brewer: the tiles are then read-only. */
  onPlace?: (space: SpaceId) => void;
}

export function Brewery({ game, onPlace }: BreweryProps) {
  const placing = !!onPlace && game.step?.type === 'place';
  const occupantName = (space: SpaceId) => {
    const occupant = game.board.spaces[space];
    return occupant === null ? null : game.players[occupant].name;
  };

  return (
    <section aria-labelledby="microbrew-brewery-heading" className={cn(panelClassName, 'space-y-3')}>
      <h3 id="microbrew-brewery-heading" className="text-lg font-semibold">
        Brewery
      </h3>
      <ul className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {JOB_SPACES.map(({ id, job }) => {
          const occupant = occupantName(id);
          const brewmaster = game.board.brewmaster === id;
          const block = placing ? getPlacementBlock(game, id) : null;
          const detail = [occupant ? `${occupant}'s brewer` : 'Empty', brewmaster ? 'Brewmaster' : null]
            .filter(Boolean)
            .join(' · ');
          const name = `${JOB_LABELS[job]}${id.startsWith('brew-') ? ` space ${id.slice(-1)}` : ''}`;
          const label = `${name}: ${detail}${placing && block ? `. ${block}` : ''}`;
          const content = (
            <>
              <span className="block font-semibold">{JOB_LABELS[job]}</span>
              <span className={cn('block text-xs', mutedClassName)}>{JOB_SUMMARIES[job]}</span>
              <span className="block text-sm font-medium mt-1">{detail}</span>
              {placing && block && <span className={cn('block text-xs mt-1', mutedClassName)}>{block}</span>}
            </>
          );
          return (
            <li key={id}>
              {placing ? (
                <Button
                  variant="secondary"
                  fullWidth
                  disabled={!!block}
                  aria-label={label}
                  title={JOB_SUMMARIES[job]}
                  onClick={() => onPlace(id)}
                  className={cn(
                    'h-full !text-left !items-start !justify-start flex-col',
                    !block && activeTintClassName
                  )}
                >
                  {content}
                </Button>
              ) : (
                <div
                  role="group"
                  aria-label={label}
                  className="h-full rounded-[var(--corner-md)] border border-light-line dark:border-dark-line p-3 text-left"
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
