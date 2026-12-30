'use client';

import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/Button';
import type { MicrobrewActions } from '@/hooks/useMicrobrewGame';
import type { BeerColour } from '@/lib/microbrew/data';
import { getLegalTargets, sameSlot, tokenAt } from '@/lib/microbrew/copper';
import { decidingPlayer, type CopperSlot, type GameState, type PlayerIndex } from '@/lib/microbrew/game';
import { cn } from '@/lib/utils';
import { Brewery } from './Brewery';
import { BeerColourBadge, CustomerCard, RecipeCard, reputationLabel } from './cards';
import { Copper } from './Copper';
import { activeTintClassName, mutedClassName, panelClassName } from './ui';

// The game screen: an action panel for whatever the game is waiting on, the
// shared Brewery, both players' breweries, the shared table and a log. The
// deciding player's own Copper is the interactive board.

interface GameScreenProps {
  game: GameState;
  recipeBacks: [BeerColour[], BeerColour[]];
  /** What the last action did (possibly several events), read out to screen readers. */
  announcements: string[];
  actions: MicrobrewActions;
}

type CopperInteraction = Pick<
  ComponentProps<typeof Copper>,
  'onSlotClick' | 'isSlotEnabled' | 'selectedSlot' | 'targetSlots'
>;

interface PlayerPanelProps {
  game: GameState;
  index: PlayerIndex;
  recipeBacks: BeerColour[];
  /** Makes this player's Copper the interactive board. */
  interaction?: CopperInteraction;
}

function PlayerPanel({ game, index, recipeBacks, interaction }: PlayerPanelProps) {
  const player = game.players[index];
  const turn = game.phase === 'playing' && game.currentPlayer === index;
  return (
    <section aria-label={`${player.name}'s brewery`} className={cn(panelClassName, 'space-y-3')}>
      <h3 className="text-lg font-semibold">
        {player.name}
        {turn && <span className={cn(mutedClassName, 'ml-2 font-normal')}>(turn)</span>}
      </h3>
      <p className="text-sm">
        Cash ${player.cash} · {player.readyBrewers} of {player.brewers} brewers ready · {player.reputation.length}{' '}
        secret reputation cards
      </p>
      <div className="flex items-center gap-2 text-sm">
        Recipe backs:
        {recipeBacks.map((colour, i) => (
          <BeerColourBadge key={i} colour={colour} />
        ))}
      </div>
      <div className={cn('py-2 rounded-[var(--corner-md)]', interaction && activeTintClassName)}>
        <Copper copper={player.copper} label={`${player.name}'s Copper`} {...interaction} />
      </div>
      <div>
        <h4 className="text-sm font-medium mb-2">Loyal customers</h4>
        <div className="space-y-2">
          {player.loyalCustomers.map((customer) => (
            <CustomerCard key={customer.id} customer={customer} />
          ))}
        </div>
      </div>
    </section>
  );
}

function ReturnRecipeStep({ game, onReturnRecipe }: { game: GameState; onReturnRecipe: (id: string) => void }) {
  // Hot-seat: the hand stays hidden until the player it belongs to asks to see it.
  const [revealed, setRevealed] = useState(false);
  const player = game.players[game.currentPlayer];
  const opponent = game.players[game.firstPlayer];

  if (!revealed) {
    return (
      <div className="space-y-3">
        <p>
          {player.name} is going second, so they drew an extra recipe. {opponent.name}, look away while {player.name}{' '}
          chooses one to shuffle back into the deck.
        </p>
        <Button variant="primary" onClick={() => setRevealed(true)}>
          Show {player.name}&apos;s hand
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p>{player.name}, choose a recipe to shuffle back into the deck. You&apos;ll keep the other.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {player.recipeHand.map((recipe) => (
          <div key={recipe.id} className="space-y-2">
            <RecipeCard recipe={recipe} />
            <Button variant="secondary" size="sm" onClick={() => onReturnRecipe(recipe.id)}>
              Return this recipe
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

interface BrewStepProps {
  game: GameState;
  picked: CopperSlot | null;
  onCancel: () => void;
  onEndBrew: () => void;
}

function BrewStep({ game, picked, onCancel, onEndBrew }: BrewStepProps) {
  const player = game.players[decidingPlayer(game)];
  const swaps = game.brew?.swaps ?? 0;
  const instruction = game.brew
    ? `${player.name} is brewing: ${swaps} ${swaps === 1 ? 'swap' : 'swaps'} so far. Keep swapping the same token into a highlighted spot, or end the brew here.`
    : picked
      ? 'Now pick a highlighted neighbour to swap with, or pick a different token.'
      : `${player.name}, Brew: pick a token in your Copper to move. It can keep swapping for as long as it has a legal move.`;

  return (
    <div className="space-y-3">
      <p>{instruction}</p>
      {/* Fixed-height row so the board below doesn't jump as buttons come and go mid-puzzle. */}
      <div className="flex flex-wrap items-center gap-3 min-h-10">
        {game.brew && (
          <Button variant="primary" size="sm" onClick={onEndBrew}>
            End brew
          </Button>
        )}
        {!game.brew && picked && (
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
      <p className={mutedClassName}>
        Tokens swap along the lines. Light malts rise and dark malts sink: a swap always leaves the lighter malt on top.
        Hops swap with anything.
      </p>
    </div>
  );
}

/** The action panel's heading and instructions for the current step. */
function StepPanel({
  game,
  actions,
  picked,
  setPicked,
}: {
  game: GameState;
  actions: MicrobrewActions;
  picked: CopperSlot | null;
  setPicked: (slot: CopperSlot | null) => void;
}) {
  const step = game.step;
  const deciding = game.players[decidingPlayer(game)];
  const opponent = game.players[game.currentPlayer === 0 ? 1 : 0];

  if (game.phase === 'returnRecipe') {
    return <ReturnRecipeStep game={game} onReturnRecipe={actions.returnRecipe} />;
  }
  if (game.phase === 'hopSwap') {
    return (
      <>
        <p>
          {deciding.name}, pick a malt in your highlighted Copper to replace with your starting hop. The malt goes back
          in the tin.
        </p>
        <p className={mutedClassName}>Tip: choose one of the 4 malts in the middle.</p>
      </>
    );
  }
  if (step?.type === 'place') {
    const ready = deciding.readyBrewers;
    return (
      <p>
        {deciding.name}, send one of your {ready} ready {ready === 1 ? 'brewer' : 'brewers'} to a job in the Brewery.
        You can take a space from {opponent.name}&apos;s brewer, but not from your own.
      </p>
    );
  }
  if (step?.type === 'brewmasterOffer') {
    return (
      <div className="space-y-3">
        <p>
          {game.players[game.currentPlayer].name} sent a brewer to the Brewmaster&apos;s space, so {deciding.name} may
          take a free Brew now, without using a brewer.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" size="sm" onClick={() => actions.answerBrewmasterOffer(true)}>
            Take the free Brew
          </Button>
          <Button variant="secondary" size="sm" onClick={() => actions.answerBrewmasterOffer(false)}>
            No thanks
          </Button>
        </div>
      </div>
    );
  }
  if (step?.type === 'job' && step.job === 'brew') {
    return (
      <BrewStep
        game={game}
        picked={picked}
        onCancel={() => setPicked(null)}
        onEndBrew={() => {
          setPicked(null);
          actions.endBrew();
        }}
      />
    );
  }
  return null;
}

function headingFor(game: GameState): string {
  if (game.phase === 'returnRecipe' || game.phase === 'hopSwap') return 'Setup';
  if (game.phase === 'finished') return 'Game over';
  const step = game.step;
  const name = game.players[decidingPlayer(game)].name;
  if (step?.type === 'brewmasterOffer' || (step?.type === 'job' && step.space === null)) {
    return `Round ${game.round} · ${name}'s free Brew`;
  }
  return `Round ${game.round} · ${name}'s turn`;
}

export function GameScreen({ game, recipeBacks, announcements, actions }: GameScreenProps) {
  const { board } = game;
  const decider = decidingPlayer(game);
  const player = game.players[decider];
  const step = game.step;

  // Brew: a token picked but not yet swapped is UI-only; once it has swapped,
  // the engine's game.brew says which token is moving.
  const [picked, setPicked] = useState<CopperSlot | null>(null);
  const brewing = step?.type === 'job' && step.job === 'brew';
  const movingSlot = game.brew?.slot ?? (brewing ? picked : null);
  const targets = movingSlot ? getLegalTargets(player.copper, movingSlot) : [];
  const isTarget = (slot: CopperSlot) => targets.some((t) => sameSlot(t, slot));

  let interaction: CopperInteraction | undefined;
  if (game.phase === 'hopSwap') {
    interaction = {
      onSlotClick: actions.swapSetupHop,
      isSlotEnabled: (slot) => {
        const token = tokenAt(player.copper, slot);
        return !!token && token !== 'hops';
      },
    };
  } else if (brewing) {
    interaction = {
      selectedSlot: movingSlot,
      targetSlots: targets,
      // Mid-chain only the moving token's targets are live; otherwise any token
      // with a legal move can be picked (or re-picked).
      isSlotEnabled: (slot) => isTarget(slot) || (!game.brew && getLegalTargets(player.copper, slot).length > 0),
      onSlotClick: (slot) => {
        if (movingSlot && isTarget(slot)) {
          setPicked(null);
          actions.brewSwap(movingSlot, slot);
          return;
        }
        setPicked(picked && sameSlot(picked, slot) ? null : slot);
      },
    };
  }

  const recentLog = game.log.slice(-6);

  return (
    <div className="py-8 space-y-6">
      <section aria-labelledby="microbrew-action-heading" className={cn(panelClassName, 'space-y-3')}>
        <h2 id="microbrew-action-heading" className="text-2xl font-bold">
          {headingFor(game)}
        </h2>
        <StepPanel game={game} actions={actions} picked={picked} setPicked={setPicked} />
        {/* Everything the last action did, read out to screen readers as it happens. */}
        <p role="status" className="text-sm font-medium">
          {announcements.join(' ')}
        </p>
        <Button variant="ghost" size="sm" onClick={actions.resetGame}>
          New game
        </Button>
      </section>

      {game.phase === 'playing' && (
        <Brewery game={game} onPlace={step?.type === 'place' ? actions.placeBrewer : undefined} />
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {([0, 1] as const).map((index) => (
          <PlayerPanel
            key={index}
            game={game}
            index={index}
            recipeBacks={recipeBacks[index]}
            interaction={index === decider ? interaction : undefined}
          />
        ))}
      </div>

      <section aria-label="Shared table" className={cn(panelClassName, 'space-y-4')}>
        <h3 className="text-lg font-semibold">Shared table</h3>
        <p className="text-sm">
          Brewmaster on <span className="capitalize">{board.brewmaster}</span> · Tin: {board.tin.length} tokens ·
          Supply: {board.supply.upgradeTokens} upgrade tokens,{' '}
          {board.supply.spareBrewers[0] + board.supply.spareBrewers[1]} spare brewers
        </p>
        <p className="text-sm">Public reputation: {reputationLabel(board.publicReputation)}</p>
        <div>
          <h4 className="text-sm font-medium mb-2">Thirsty customers</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {board.thirstyCustomers.map((customer) => (
              <CustomerCard key={customer.id} customer={customer} />
            ))}
          </div>
        </div>
        <div>
          <h4 className="text-sm font-medium mb-2">Revealed recipes</h4>
          <div className="grid gap-3 sm:grid-cols-3">
            {board.revealedRecipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        </div>
      </section>

      {recentLog.length > 0 && (
        <section aria-label="Game log" className={cn(panelClassName, 'space-y-2')}>
          <h3 className="text-lg font-semibold">What happened</h3>
          <ol className={cn('space-y-1 list-none', mutedClassName)}>
            {recentLog.map((entry, i) => (
              <li key={game.log.length - recentLog.length + i}>{entry}</li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
