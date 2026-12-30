'use client';

import { Button } from '@/components/Button';
import type { MicrobrewActions } from '@/hooks/useMicrobrewGame';
import { fermentOutcome, isFullyFermented, RATING_LABELS, recipeName, servePayout } from '@/lib/microbrew/beer';
import { spaceLabel } from '@/lib/microbrew/brewery';
import type { MaltColour, Recipe, TokenType } from '@/lib/microbrew/data';
import {
  decidingPlayer,
  hopSlots,
  manageBlock,
  MANAGE_COSTS,
  MANAGE_LABELS,
  MANAGE_OPTIONS,
  returnableSpaces,
  servableCustomers,
  tinMalts,
  type CopperSlot,
  type GameState,
  type ManageOption,
} from '@/lib/microbrew/game';
import { cn } from '@/lib/utils';
import { BottleSpaces, RecipeCard } from './cards';
import { FocusCatcher } from './focus';
import { cardGridClassName, mutedClassName, selectedCardClassName } from './ui';

// Action-panel steps for the jobs that need the player's choices. Each step
// gets the game, the actions, and any UI-only picks GameScreen holds for it.

interface StepProps {
  game: GameState;
  actions: MicrobrewActions;
}

/** The player's picks while bottling, before they commit. */
export interface BottlePicks {
  recipeId: string | null;
  column: number | null;
  /** Token index (in the column) for each bottle space. */
  arrangement: number[] | null;
  /** A bottle space picked to swap with another. */
  swapFrom: number | null;
}

interface BottleStepProps extends StepProps {
  picks: BottlePicks;
  onPicks: (picks: BottlePicks) => void;
  handShown: boolean;
  onShowHand: () => void;
}

function RecipeChoice({ recipe, chosen, onChoose }: { recipe: Recipe; chosen: boolean; onChoose: () => void }) {
  return (
    <div className="space-y-2">
      <RecipeCard recipe={recipe} className={cn(chosen && selectedCardClassName)} />
      <Button variant={chosen ? 'primary' : 'secondary'} size="sm" aria-pressed={chosen} onClick={onChoose}>
        {chosen ? 'Chosen' : 'Use this recipe'}
      </Button>
    </div>
  );
}

export function BottleStep({ game, actions, picks, onPicks, handShown, onShowHand }: BottleStepProps) {
  const player = game.players[decidingPlayer(game)];
  const recipe = [...player.recipeHand, ...game.board.revealedRecipes].find((r) => r.id === picks.recipeId) ?? null;
  const tokens = picks.column === null ? null : (player.copper[picks.column] as TokenType[]);
  const arrangement = picks.arrangement ?? [0, 1, 2, 3];
  const choose = (id: string) => onPicks({ ...picks, recipeId: id, arrangement: null, swapFrom: null });

  return (
    <div className="space-y-4">
      <p>
        {player.name}, Bottle: choose a recipe, pick a full column in your Copper, then place its tokens on the
        recipe&apos;s bottle spaces. A token on the space marked with its own malt ferments away cleanly.
      </p>

      <div className="space-y-2">
        <h3 className="font-semibold">1. Choose a recipe</h3>
        <h4 className="text-sm font-medium">Revealed recipes</h4>
        {game.board.revealedRecipes.length === 0 && <p className={mutedClassName}>None on the table.</p>}
        <div className={cardGridClassName}>
          {game.board.revealedRecipes.map((r) => (
            <RecipeChoice key={r.id} recipe={r} chosen={r.id === picks.recipeId} onChoose={() => choose(r.id)} />
          ))}
        </div>
        <h4 className="text-sm font-medium">Your hand</h4>
        {handShown ? (
          <FocusCatcher className={cardGridClassName}>
            {player.recipeHand.length === 0 && <p className={mutedClassName}>No recipes in your hand.</p>}
            {player.recipeHand.map((r) => (
              <RecipeChoice key={r.id} recipe={r} chosen={r.id === picks.recipeId} onChoose={() => choose(r.id)} />
            ))}
          </FocusCatcher>
        ) : (
          <Button variant="secondary" size="sm" onClick={onShowHand}>
            Show my cards
          </Button>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">2. Pick a full column in your Copper</h3>
        <p className={mutedClassName}>
          {picks.column === null ? 'Tap any token in a full column.' : `Column ${picks.column + 1} chosen.`}
        </p>
      </div>

      {recipe && tokens && (
        <div className="space-y-2">
          <h3 className="font-semibold">3. Place the tokens</h3>
          <p className={mutedClassName}>
            Tap two spaces to swap their tokens. They start matched to the recipe as well as they can be.
          </p>
          <BottleSpaces
            malts={recipe.malts}
            tokens={arrangement.map((i) => tokens[i])}
            selected={picks.swapFrom}
            onSpaceClick={(space) => {
              if (picks.swapFrom === null) {
                onPicks({ ...picks, arrangement, swapFrom: space });
                return;
              }
              const next = [...arrangement];
              [next[picks.swapFrom], next[space]] = [next[space], next[picks.swapFrom]];
              onPicks({ ...picks, arrangement: next, swapFrom: null });
            }}
          />
          <Button
            variant="primary"
            onClick={() => actions.bottle(recipe.id, picks.column as number, arrangement)}
            className="mt-2"
          >
            Bottle the {recipeName(recipe)}
          </Button>
        </div>
      )}
    </div>
  );
}

export function FermentStep({ game, actions }: StepProps) {
  const step = game.step;
  if (step?.type !== 'ferment') return null;
  const [turn, ...rest] = step.queue;
  const owner = game.players[turn.player];
  const beer = owner.beers.find((b) => b.recipe.id === turn.recipeId);
  if (!beer) return null;

  return (
    <div className="space-y-3">
      <p>
        The bottles ferment. {owner.name}, pick which token in your {recipeName(beer.recipe)} ferments. A malt on its
        own marked space is discarded; anything else becomes the contaminant, unless the beer is already contaminated.
      </p>
      <BottleSpaces
        malts={beer.recipe.malts}
        tokens={beer.bottle}
        isSpaceEnabled={(i) => beer.bottle[i] !== null}
        caption={(i) => {
          if (beer.bottle[i] === null) return null;
          return fermentOutcome(beer, i) === 'discard' ? 'Discarded' : 'Contaminates';
        }}
        onSpaceClick={actions.chooseFermentToken}
      />
      {rest.length > 0 && (
        <p className={mutedClassName}>
          {rest.length} more {rest.length === 1 ? 'bottle' : 'bottles'} to ferment after this one.
        </p>
      )}
    </div>
  );
}

interface ServeStepProps extends StepProps {
  recipeId: string | null;
  onChooseBeer: (recipeId: string) => void;
}

export function ServeStep({ game, actions, recipeId, onChooseBeer }: ServeStepProps) {
  const index = decidingPlayer(game);
  const player = game.players[index];
  const ready = player.beers.filter(isFullyFermented);
  const beer = ready.length === 1 ? ready[0] : (ready.find((b) => b.recipe.id === recipeId) ?? null);
  const customers = servableCustomers(game, index);

  return (
    <div className="space-y-3">
      <p>
        {player.name}, Serve: choose a fermented beer and a customer. Perfect wins a loyal customer and brings one of
        your brewers home; anything less leaves the customer not thirsty.
      </p>
      {ready.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {ready.map((b) => (
            <Button
              key={b.recipe.id}
              variant={b === beer ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={b === beer}
              onClick={() => onChooseBeer(b.recipe.id)}
            >
              <span className="first-letter:uppercase">{recipeName(b.recipe)}</span>
              {b.contaminant && ' (contaminated)'}
            </Button>
          ))}
        </div>
      )}
      {beer && (
        <ul className="grid gap-2 sm:grid-cols-2 list-none">
          {customers.map((customer) => {
            const { rating, payment } = servePayout(beer, customer);
            const loyal = player.loyalCustomers.includes(customer);
            return (
              <li key={customer.id}>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => actions.serve(beer.recipe.id, customer.id)}
                  className="!justify-between"
                >
                  <span>
                    {customer.name}
                    <span className={cn(mutedClassName, 'ml-1')}>{loyal ? '(your loyal)' : '(thirsty)'}</span>
                  </span>
                  <span>
                    {RATING_LABELS[rating]} · ${payment}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ReturnBrewerStep({ game, actions }: StepProps) {
  const step = game.step;
  if (step?.type !== 'returnBrewer') return null;
  const name = game.players[step.player].name;
  return (
    <div className="space-y-3">
      <p>
        {step.job === 'serve' ? `Perfect! ${name}, pick` : `Overtime: ${name}, pick`} one of your brewers in the Brewery
        to come home to your Ready Area.
      </p>
      <div className="flex flex-wrap gap-2">
        {returnableSpaces(game).map((space) => (
          <Button key={space} variant="secondary" size="sm" onClick={() => actions.returnBrewer(space)}>
            The brewer on {spaceLabel(space)}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function ManageStep({ game, actions }: StepProps) {
  const index = decidingPlayer(game);
  const player = game.players[index];
  return (
    <div className="space-y-3">
      <p>
        {player.name}, Manage: pay for one of these. You have ${player.cash}.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2 list-none">
        {MANAGE_OPTIONS.map((option) => {
          const block = manageBlock(game, index, option);
          return (
            <li key={option}>
              <Button
                variant="secondary"
                fullWidth
                disabled={!!block}
                onClick={() => actions.manage(option)}
                className="!justify-between flex-wrap"
              >
                <span>
                  {MANAGE_LABELS[option]} · ${MANAGE_COSTS[option]}
                </span>
                <span className={cn('text-xs', mutedClassName)}>{block ?? MANAGE_EFFECTS[option]}</span>
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const MANAGE_EFFECTS: Record<ManageOption, string> = {
  overtime: 'Take back one of your other brewers',
  research: 'Draw 3: reveal one, keep one',
  hireStaff: 'Your third brewer joins the crew',
  upgrade: "Open your Copper's side tank",
};

export interface ResearchPicks {
  reveal: string | null;
  keep: string | null;
}

interface ResearchStepProps extends StepProps {
  picks: ResearchPicks;
  onPicks: (picks: ResearchPicks) => void;
  /** The drawn cards are as secret as a hand, so they wait for "Show my cards". */
  cardsShown: boolean;
  onShowCards: () => void;
}

/** 3 Recipes: the drawn cards are the player's to see, like a hand, so this is the deciding player's view. */
export function ResearchStep({ game, actions, picks, onPicks, cardsShown, onShowCards }: ResearchStepProps) {
  const step = game.step;
  if (step?.type !== 'research') return null;
  const name = game.players[step.player].name;
  const needed = Math.min(step.drawn.length, 2);
  const chosen = [picks.reveal, picks.keep].filter(Boolean).length;
  if (!cardsShown) {
    return (
      <div className="space-y-3">
        <p>
          {name} drew {step.drawn.length === 1 ? 'a recipe' : `${step.drawn.length} recipes`}. Everyone else, look away.
        </p>
        <Button variant="primary" onClick={onShowCards}>
          Show my cards
        </Button>
      </div>
    );
  }
  return (
    <FocusCatcher className="space-y-3">
      <p>
        {name}, 3 Recipes: choose one to add to the revealed recipes and one to keep in your hand.
        {step.drawn.length > 2 && ' The last is shuffled back into the deck.'}
        {step.drawn.length === 1 && ' Only one was left in the deck: reveal it or keep it.'}
      </p>
      <div className={cardGridClassName}>
        {step.drawn.map((recipe) => {
          const role = picks.reveal === recipe.id ? 'reveal' : picks.keep === recipe.id ? 'keep' : null;
          const set = (next: 'reveal' | 'keep') => {
            const cleared = {
              reveal: picks.reveal === recipe.id ? null : picks.reveal,
              keep: picks.keep === recipe.id ? null : picks.keep,
            };
            onPicks({ ...cleared, [next]: role === next ? null : recipe.id });
          };
          return (
            <div key={recipe.id} className="space-y-2">
              <RecipeCard recipe={recipe} className={cn(role && selectedCardClassName)} />
              <div className="flex gap-2">
                <Button
                  variant={role === 'reveal' ? 'primary' : 'secondary'}
                  size="sm"
                  aria-pressed={role === 'reveal'}
                  onClick={() => set('reveal')}
                >
                  Reveal
                </Button>
                <Button
                  variant={role === 'keep' ? 'primary' : 'secondary'}
                  size="sm"
                  aria-pressed={role === 'keep'}
                  onClick={() => set('keep')}
                >
                  Keep
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      <Button
        variant="primary"
        disabled={chosen !== needed}
        onClick={() => actions.chooseResearch(picks.reveal, picks.keep)}
      >
        Confirm
      </Button>
    </FocusCatcher>
  );
}

const MALT_OPTIONS: { malt: MaltColour; label: string }[] = [
  { malt: 'yellow', label: 'Light' },
  { malt: 'orange', label: 'Medium' },
  { malt: 'brown', label: 'Dark' },
];

interface FlushStepProps extends StepProps {
  /** Malt chosen for each hop slot ("column-slot"); a hop with no entry is kept. */
  picks: Record<string, MaltColour>;
  onPicks: (picks: Record<string, MaltColour>) => void;
}

export function FlushStep({ game, actions, picks, onPicks }: FlushStepProps) {
  const index = decidingPlayer(game);
  const player = game.players[index];
  const inTin = tinMalts(game);
  const hops = hopSlots(player.copper);
  const used = (malt: MaltColour) => Object.values(picks).filter((m) => m === malt).length;
  const key = (slot: CopperSlot) => `${slot.column}-${slot.slot}`;

  return (
    <div className="space-y-3">
      <p>
        {player.name}, Flush: the discarded tokens are back in the tin. You may swap any of the hops in your Copper for
        malts you choose from the tin. The tin has {inTin.yellow} light, {inTin.orange} medium and {inTin.brown} dark
        malts.
      </p>
      <ul className="space-y-2 list-none">
        {hops.map((slot) => {
          const current = picks[key(slot)] ?? null;
          return (
            <li key={key(slot)} className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">
                Hop in column {slot.column + 1}, slot {slot.slot + 1}:
              </span>
              <Button
                variant={current === null ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={current === null}
                onClick={() => {
                  const next = { ...picks };
                  delete next[key(slot)];
                  onPicks(next);
                }}
              >
                Keep hop
              </Button>
              {MALT_OPTIONS.map(({ malt, label }) => (
                <Button
                  key={malt}
                  variant={current === malt ? 'primary' : 'secondary'}
                  size="sm"
                  aria-pressed={current === malt}
                  disabled={current !== malt && used(malt) >= inTin[malt]}
                  onClick={() => onPicks({ ...picks, [key(slot)]: malt })}
                >
                  {label}
                </Button>
              ))}
            </li>
          );
        })}
      </ul>
      <Button
        variant="primary"
        onClick={() =>
          actions.flush(hops.filter((slot) => picks[key(slot)]).map((slot) => ({ slot, malt: picks[key(slot)] })))
        }
      >
        Done
      </Button>
    </div>
  );
}

interface AdvertiseStepProps extends StepProps {
  recipeId: string | null;
  onChooseBeer: (recipeId: string) => void;
}

export function AdvertiseStep({ game, actions, recipeId, onChooseBeer }: AdvertiseStepProps) {
  const index = decidingPlayer(game);
  const player = game.players[index];
  const clean = player.beers.filter((b) => isFullyFermented(b) && !b.contaminant);
  const beer = clean.length === 1 ? clean[0] : (clean.find((b) => b.recipe.id === recipeId) ?? null);
  const customers = game.board.thirstyCustomers.filter((c) => !game.board.faceDown.includes(c.id));

  return (
    <div className="space-y-3">
      <p>
        {player.name}, Advertise: choose a thirsty customer to become your loyal customer. There&apos;s no tasting and
        they don&apos;t pay; your recipe goes back to your hand.
      </p>
      {clean.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {clean.map((b) => (
            <Button
              key={b.recipe.id}
              variant={b === beer ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={b === beer}
              onClick={() => onChooseBeer(b.recipe.id)}
            >
              <span className="first-letter:uppercase">{recipeName(b.recipe)}</span>
            </Button>
          ))}
        </div>
      )}
      {beer && (
        <div className="flex flex-wrap gap-2">
          {customers.map((customer) => (
            <Button
              key={customer.id}
              variant="secondary"
              onClick={() => actions.advertise(beer.recipe.id, customer.id)}
            >
              Win {customer.name}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
