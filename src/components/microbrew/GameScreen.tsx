'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import type { MicrobrewActions } from '@/hooks/useMicrobrewGame';
import { suggestArrangement } from '@/lib/microbrew/beer';
import type { BeerColour, MaltColour, TokenType } from '@/lib/microbrew/data';
import { getLegalTargets, sameSlot, tokenAt } from '@/lib/microbrew/copper';
import {
  bottleableColumns,
  decidingPlayer,
  type CopperSlot,
  type GameState,
  type PlayerIndex,
} from '@/lib/microbrew/game';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Brewery } from './Brewery';
import { CustomerCard, RecipeCard, ReputationCardFace } from './cards';
import { PlayerPanel, type CopperInteraction } from './PlayerPanel';
import { FinalScores, RevealReputationStep } from './Scoring';
import {
  AdvertiseStep,
  BottleStep,
  FermentStep,
  FlushStep,
  ManageStep,
  ResearchStep,
  ReturnBrewerStep,
  ServeStep,
  type BottlePicks,
  type ResearchPicks,
} from './steps';
import { focusIsLost, useCatchFocus } from './focus';
import { cardGridClassName, mutedClassName, panelClassName } from './ui';

// The game screen: an action panel for whatever the game is waiting on, the
// shared Brewery, both players' breweries, the shared table and a log. The
// deciding player's own Copper is the interactive board.

interface GameScreenProps {
  game: GameState;
  recipeBacks: [BeerColour[], BeerColour[]];
  /** What the last action did (possibly several events), read out to screen readers. */
  announcements: string[];
  actions: MicrobrewActions;
  /** Opens the rules over the game, which carries on where it was. */
  onShowRules: () => void;
}

/**
 * State that starts over whenever `key` changes. The reset happens during
 * render (not in an effect), so stale state is never shown even for a frame -
 * which matters for the pass-and-play secret cards.
 */
function useResettingState<T>(key: string, initial: T): [T, (value: T) => void] {
  const [state, setState] = useState({ key, value: initial });
  if (state.key !== key) setState({ key, value: initial });
  const set = useCallback((value: T) => setState({ key, value }), [key]);
  return [state.key === key ? state.value : initial, set];
}

/** UI-only picks for the current step, before they're sent to the engine. */
interface StepPicks {
  /** Brew: a token picked but not yet swapped. */
  brewToken: CopperSlot | null;
  bottle: BottlePicks;
  /** Serve and Advertise: the beer chosen, when there's more than one. */
  serveRecipe: string | null;
  research: ResearchPicks;
  /** Flush: the malt chosen for each hop ("column-slot"). */
  flush: Record<string, MaltColour>;
}

const NO_PICKS: StepPicks = {
  brewToken: null,
  bottle: { recipeId: null, column: null, arrangement: null, swapFrom: null },
  serveRecipe: null,
  research: { reveal: null, keep: null },
  flush: {},
};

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

  return <ReturnRecipeChoice game={game} onReturnRecipe={onReturnRecipe} />;
}

function ReturnRecipeChoice({ game, onReturnRecipe }: { game: GameState; onReturnRecipe: (id: string) => void }) {
  const player = game.players[game.currentPlayer];
  const intro = useCatchFocus<HTMLParagraphElement>();
  return (
    <div className="space-y-3">
      <p ref={intro} tabIndex={-1} className="outline-none">
        {player.name}, choose a recipe to shuffle back into the deck. You&apos;ll keep the other.
      </p>
      <div className={cardGridClassName}>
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

function BrewStep({
  game,
  picked,
  onCancel,
  onEndBrew,
}: {
  game: GameState;
  picked: CopperSlot | null;
  onCancel: () => void;
  onEndBrew: () => void;
}) {
  const player = game.players[decidingPlayer(game)];
  const swaps = game.brew?.swaps ?? 0;
  const instruction = game.brew
    ? `${player.name} is brewing: ${swaps} ${swaps === 1 ? 'swap' : 'swaps'} so far. Keep swapping the same token into a highlighted spot, or end the brew here.`
    : picked
      ? 'Now pick a highlighted neighbour to swap with, or pick a different token.'
      : `${player.name}, Brew: pick a token in your Copper to move. It can keep swapping for as long as it has a legal move.`;

  return (
    <div className="space-y-3">
      {/* Polite: swaps mid-chain log nothing, so the role=status line stays quiet until the brew ends. */}
      <p aria-live="polite">{instruction}</p>
      {/* Fixed-height row so the board below doesn't jump as buttons come and go mid-puzzle. */}
      <div className="flex flex-wrap items-center gap-3 min-h-11">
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

// Tailwind's max-md: below the md breakpoint (48rem).
const NARROW_QUERY = '(width < 48rem)';
// Matches scroll-mt-20 on the scroll targets: clear of the site's fixed navbar.
const SCROLL_MARGIN = 80;

function headingFor(game: GameState): string {
  if (game.phase === 'returnRecipe' || game.phase === 'hopSwap') return 'Setup';
  if (game.phase === 'scoring') return 'Final scoring';
  if (game.phase === 'finished') return 'Game over';
  const step = game.step;
  const name = game.players[decidingPlayer(game)].name;
  const round = `Round ${game.round}${game.round === game.finalRound ? ' (final)' : ''}`;
  if (step?.type === 'brewmasterOffer' || (step?.type === 'job' && step.space === null)) {
    return `${round} · ${name}'s free Brew`;
  }
  if (step?.type === 'ferment') return `${round} · Fermenting`;
  return `${round} · ${name}'s turn`;
}

export function GameScreen({ game, recipeBacks, announcements, actions, onShowRules }: GameScreenProps) {
  const { board } = game;
  const decider = decidingPlayer(game);
  const player = game.players[decider];
  const step = game.step;
  const job = step?.type === 'job' ? step.job : null;

  // Picks start over whenever the game logs something, i.e. once an action
  // (or a whole Brew chain) has gone through.
  const [picks, setPicks] = useResettingState<StepPicks>(String(game.log.length), NO_PICKS);
  // Pass-and-play: secret cards hide again whenever someone else has to act.
  const [cardsShown, setCardsShown] = useResettingState(`${game.phase}-${decider}`, false);

  // Brew: a token picked but not yet swapped is UI-only; once it has swapped,
  // the engine's game.brew says which token is moving.
  const movingSlot = game.brew?.slot ?? (job === 'brew' ? picks.brewToken : null);
  const targets = movingSlot ? getLegalTargets(player.copper, movingSlot) : [];
  const isTarget = (slot: CopperSlot) => targets.some((t) => sameSlot(t, slot));
  const setBrewToken = (brewToken: CopperSlot | null) => setPicks({ ...picks, brewToken });
  const findRecipe = (id: string | null) =>
    [...player.recipeHand, ...board.revealedRecipes].find((recipe) => recipe.id === id);

  let interaction: CopperInteraction | undefined;
  if (game.phase === 'hopSwap') {
    interaction = {
      onSlotClick: actions.swapSetupHop,
      isSlotEnabled: (slot) => {
        const token = tokenAt(player.copper, slot);
        return !!token && token !== 'hops';
      },
    };
  } else if (job === 'brew') {
    interaction = {
      selectedSlot: movingSlot,
      targetSlots: targets,
      // Mid-chain only the moving token's targets are live; otherwise any token
      // with a legal move can be picked (or re-picked).
      isSlotEnabled: (slot) => isTarget(slot) || (!game.brew && getLegalTargets(player.copper, slot).length > 0),
      onSlotClick: (slot) => {
        if (movingSlot && isTarget(slot)) {
          setBrewToken(null);
          actions.brewSwap(movingSlot, slot);
          return;
        }
        setBrewToken(picks.brewToken && sameSlot(picks.brewToken, slot) ? null : slot);
      },
      // Escape drops a pick, like Cancel. Mid-chain it does nothing: ending the brew is End brew's job.
      onEscape: () => !game.brew && setBrewToken(null),
    };
  } else if (job === 'bottle') {
    const full = bottleableColumns(player.copper);
    const column = picks.bottle.column;
    interaction = {
      targetSlots: column === null ? [] : player.copper[column].map((_, slot) => ({ column, slot })),
      isSlotEnabled: (slot) => full.includes(slot.column),
      onSlotClick: (slot) => {
        const recipe = findRecipe(picks.bottle.recipeId);
        const tokens = player.copper[slot.column] as TokenType[];
        setPicks({
          ...picks,
          bottle: {
            ...picks.bottle,
            column: slot.column,
            arrangement: recipe ? suggestArrangement(tokens, recipe.malts) : null,
            swapFrom: null,
          },
        });
      },
    };
  }

  const bottlePicks = (bottle: BottlePicks) => {
    // Suggest an arrangement once both a recipe and a column are chosen.
    const recipe = findRecipe(bottle.recipeId);
    const tokens = bottle.column === null ? null : (player.copper[bottle.column] as TokenType[]);
    const arrangement = bottle.arrangement ?? (recipe && tokens ? suggestArrangement(tokens, recipe.malts) : null);
    setPicks({ ...picks, bottle: { ...bottle, arrangement } });
  };

  let stepPanel = null;
  if (game.phase === 'scoring') {
    stepPanel = (
      <RevealReputationStep
        game={game}
        actions={actions}
        cardsShown={cardsShown}
        onShowCards={() => setCardsShown(true)}
      />
    );
  } else if (game.phase === 'finished') {
    stepPanel = <FinalScores game={game} />;
  } else if (game.phase === 'returnRecipe') {
    stepPanel = <ReturnRecipeStep game={game} onReturnRecipe={actions.returnRecipe} />;
  } else if (game.phase === 'hopSwap') {
    stepPanel = (
      <>
        <p>
          {player.name}, pick a malt in your highlighted Copper to replace with your starting hop. The malt goes back in
          the tin.
        </p>
        <p className={mutedClassName}>Tip: choose one of the 4 malts in the middle.</p>
      </>
    );
  } else if (step?.type === 'place') {
    const opponent = game.players[decider === 0 ? 1 : 0];
    const ready = player.readyBrewers;
    stepPanel = (
      <p>
        {player.name}, send one of your {ready} ready {ready === 1 ? 'brewer' : 'brewers'} to a job in the Brewery. You
        can take a space from {opponent.name}&apos;s brewer, but not from your own.
      </p>
    );
  } else if (step?.type === 'brewmasterOffer') {
    stepPanel = (
      <div className="space-y-3">
        <p>
          {game.players[game.currentPlayer].name} sent a brewer to the Brewmaster&apos;s space, so {player.name} may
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
  } else if (step?.type === 'ferment') {
    stepPanel = <FermentStep game={game} actions={actions} />;
  } else if (step?.type === 'returnBrewer') {
    stepPanel = <ReturnBrewerStep game={game} actions={actions} />;
  } else if (step?.type === 'research') {
    stepPanel = (
      <ResearchStep
        game={game}
        actions={actions}
        picks={picks.research}
        onPicks={(research) => setPicks({ ...picks, research })}
        cardsShown={cardsShown}
        onShowCards={() => setCardsShown(true)}
      />
    );
  } else if (job === 'brew') {
    stepPanel = (
      <BrewStep
        game={game}
        picked={picks.brewToken}
        onCancel={() => setBrewToken(null)}
        onEndBrew={() => {
          setBrewToken(null);
          actions.endBrew();
        }}
      />
    );
  } else if (job === 'bottle') {
    stepPanel = (
      <BottleStep
        game={game}
        actions={actions}
        picks={picks.bottle}
        onPicks={bottlePicks}
        handShown={cardsShown}
        onShowHand={() => setCardsShown(true)}
      />
    );
  } else if (job === 'manage') {
    stepPanel = <ManageStep game={game} actions={actions} />;
  } else if (job === 'flush') {
    stepPanel = (
      <FlushStep game={game} actions={actions} picks={picks.flush} onPicks={(flush) => setPicks({ ...picks, flush })} />
    );
  } else if (job === 'advertise') {
    stepPanel = (
      <AdvertiseStep
        game={game}
        actions={actions}
        recipeId={picks.serveRecipe}
        onChooseBeer={(serveRecipe) => setPicks({ ...picks, serveRecipe })}
      />
    );
  } else if (job === 'serve') {
    stepPanel = (
      <ServeStep
        game={game}
        actions={actions}
        recipeId={picks.serveRecipe}
        onChooseBeer={(serveRecipe) => setPicks({ ...picks, serveRecipe })}
      />
    );
  }

  const recentLog = game.log.slice(-8);

  // Where a new decision is made: scrolled into view when it starts (below).
  const actionPanel = useRef<HTMLElement>(null);
  const actionHeading = useRef<HTMLHeadingElement>(null);
  const breweryPanel = useRef<HTMLDivElement>(null);

  // On narrow screens, while someone is working their Copper (the setup hop
  // swap, Brew, Bottle), their brewery comes first under the action panel,
  // Copper at the top, and the Brewery goes below it, so the board they tap is
  // right there. This reorders the DOM, not just the look, so keyboard and
  // screen-reader order match the screen. Desktop keeps one layout.
  const narrow = useMediaQuery(NARROW_QUERY);
  const copperFirst = narrow && !!interaction;
  const playerOrder: PlayerIndex[] = copperFirst ? [decider, decider === 0 ? 1 : 0] : [0, 1];

  const brewery = game.phase === 'playing' && (
    <div ref={breweryPanel} className="scroll-mt-20">
      <Brewery game={game} onPlace={step?.type === 'place' ? actions.placeBrewer : undefined} />
    </div>
  );
  const players = (
    <div className="grid gap-6 md:grid-cols-2">
      {playerOrder.map((index) => (
        <PlayerPanel
          key={index}
          game={game}
          index={index}
          recipeBacks={recipeBacks[index]}
          interaction={index === decider ? interaction : undefined}
          copperFirst={copperFirst && index === decider}
          secrets={
            index === decider && (game.phase === 'playing' || game.phase === 'scoring')
              ? { shown: cardsShown, onToggle: () => setCardsShown(!cardsShown) }
              : undefined
          }
        />
      ))}
    </div>
  );

  // When the game moves to a new decision, bring where it's made into view if
  // it's off screen: the Brewery for a placement, the action panel for
  // anything else. On a phone the space just tapped can be a long way from
  // either. Not on the first render, and not mid-Brew-chain.
  const decision = `${game.phase}-${step?.type}-${job}-${decider}`;
  const placing = step?.type === 'place';
  const lastDecision = useRef(decision);
  useEffect(() => {
    if (lastDecision.current === decision) return;
    lastDecision.current = decision;
    const panel = (placing ? breweryPanel.current : null) ?? actionPanel.current;
    if (!panel) return;
    // Its top already on screen (it can be taller than the screen): leave the page alone.
    // "On screen" means below the site's fixed navbar (the same 80px as scroll-mt-20).
    const { top } = panel.getBoundingClientRect();
    if (top >= SCROLL_MARGIN && top < window.innerHeight * 0.6) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    panel.scrollIntoView?.({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [decision, placing]);

  // Keyboard and screen-reader users: when an action takes away the control
  // that had focus (a Brewery space once taken, End brew, a step's last
  // button), focus would fall back to the top of the page. Catch it on the
  // action heading instead, which names the new decision. Its scrolling is
  // left to the effect above.
  const focusKey = `${decision}-${game.log.length}-${movingSlot ? `${movingSlot.column}-${movingSlot.slot}` : ''}`;
  const lastFocusKey = useRef(focusKey);
  useEffect(() => {
    if (lastFocusKey.current === focusKey) return;
    lastFocusKey.current = focusKey;
    if (focusIsLost()) actionHeading.current?.focus({ preventScroll: true });
  }, [focusKey]);

  return (
    <div className="py-8 flex flex-col gap-6">
      <section
        ref={actionPanel}
        aria-labelledby="microbrew-action-heading"
        // Clear of the site's fixed navbar when scrolled to.
        className={cn(panelClassName, 'space-y-3 scroll-mt-20')}
      >
        <h2 id="microbrew-action-heading" ref={actionHeading} tabIndex={-1} className="text-2xl font-bold outline-none">
          {headingFor(game)}
        </h2>
        {stepPanel}
        {/* Everything the last action did, read out to screen readers as it happens. */}
        <p role="status" className="text-sm font-medium">
          {announcements.join(' ')}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {game.phase === 'finished' ? (
            <Button variant="primary" onClick={actions.resetGame}>
              Play again
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={actions.resetGame}>
              New game
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onShowRules}>
            How to play
          </Button>
        </div>
      </section>

      {!copperFirst && brewery}
      {players}
      {copperFirst && brewery}

      <section aria-label="Shared table" className={cn(panelClassName, 'space-y-4')}>
        <h3 className="text-lg font-semibold">Shared table</h3>
        <p className="text-sm">
          Brewmaster on <span className="capitalize">{board.brewmaster}</span> · Tin: {board.tin.length} tokens ·
          Discard: {board.discard.length} tokens · Customer deck: {board.customerDeck.length} · Recipe deck:{' '}
          {board.recipeDeck.length}
        </p>
        <p className="text-sm">
          Supply: {board.supply.upgradeTokens} upgrade tokens,{' '}
          {board.supply.spareBrewers[0] + board.supply.spareBrewers[1]} spare brewers
        </p>
        <div>
          <h4 className="text-sm font-medium mb-2">Shared reputation card</h4>
          <div className={cardGridClassName}>
            <ReputationCardFace card={board.publicReputation} />
          </div>
        </div>
        <div>
          <h4 className="text-sm font-medium mb-2">Thirsty customers</h4>
          <div className={cardGridClassName}>
            {board.thirstyCustomers.map((customer) => (
              <CustomerCard key={customer.id} customer={customer} faceDown={board.faceDown.includes(customer.id)} />
            ))}
          </div>
        </div>
        <div>
          <h4 className="text-sm font-medium mb-2">Revealed recipes</h4>
          <div className={cardGridClassName}>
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
