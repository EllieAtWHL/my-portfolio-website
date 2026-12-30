'use client';

import { Button } from '@/components/Button';
import type { MicrobrewActions } from '@/hooks/useMicrobrewGame';
import { fermentOutcome, isFullyFermented, RATING_LABELS, recipeName, servePayout } from '@/lib/microbrew/beer';
import { spaceLabel } from '@/lib/microbrew/brewery';
import type { Recipe, TokenType } from '@/lib/microbrew/data';
import { decidingPlayer, placedSpaces, servableCustomers, type GameState } from '@/lib/microbrew/game';
import { cn } from '@/lib/utils';
import { BottleSpaces, RecipeCard } from './cards';
import { activeTintClassName, mutedClassName } from './ui';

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
      <RecipeCard recipe={recipe} className={cn(chosen && activeTintClassName)} />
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
        <div className="grid gap-3 sm:grid-cols-3">
          {game.board.revealedRecipes.map((r) => (
            <RecipeChoice key={r.id} recipe={r} chosen={r.id === picks.recipeId} onChoose={() => choose(r.id)} />
          ))}
        </div>
        <h4 className="text-sm font-medium">Your hand</h4>
        {handShown ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {player.recipeHand.length === 0 && <p className={mutedClassName}>No recipes in your hand.</p>}
            {player.recipeHand.map((r) => (
              <RecipeChoice key={r.id} recipe={r} chosen={r.id === picks.recipeId} onChoose={() => choose(r.id)} />
            ))}
          </div>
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
  const index = decidingPlayer(game);
  return (
    <div className="space-y-3">
      <p>
        Perfect! {game.players[index].name}, pick one of your brewers in the Brewery to come home to your Ready Area.
      </p>
      <div className="flex flex-wrap gap-2">
        {placedSpaces(game, index).map((space) => (
          <Button key={space} variant="secondary" size="sm" onClick={() => actions.returnBrewer(space)}>
            The brewer on {spaceLabel(space)}
          </Button>
        ))}
      </div>
    </div>
  );
}
