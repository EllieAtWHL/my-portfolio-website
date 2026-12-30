// Beer: bottling, fermenting and rating, as pure functions over a single
// bottled beer. Checked against the rulebook's Bottle, Serve and Fermenting
// Beer sections (rules p.14-17). game.ts wires these into the Work phase.

import type { Customer, MaltColour, MaltQuartet, Rating, Recipe, TokenType } from './data';

/** A recipe being bottled and fermented, until it's served (or used to Advertise). */
export interface Beer {
  recipe: Recipe;
  /**
   * The recipe's 4 bottle spaces, in the recipe's malt order: `bottle[i]` sits
   * on the space marked `recipe.malts[i]`. null once that token has fermented.
   */
  bottle: (TokenType | null)[];
  /** The recipe's contaminant area. It only ever holds one token. */
  contaminant: TokenType | null;
}

export const RATINGS: readonly Rating[] = ['perfect', 'smooth', 'rough', 'muddled'];

export const RATING_LABELS: Record<Rating, string> = {
  perfect: 'Perfect',
  smooth: 'Smooth',
  rough: 'Rough',
  muddled: 'Muddled',
};

/** Ready to serve: nothing left on the bottle spaces (the contaminant area doesn't count). */
export const isFullyFermented = (beer: Beer): boolean => beer.bottle.every((token) => token === null);

export const isContaminated = (beer: Beer): boolean => beer.contaminant !== null;

/** What fermenting the token on bottle space `index` would do. */
export function fermentOutcome(beer: Beer, index: number): 'discard' | 'contaminate' {
  const token = beer.bottle[index];
  if (token === null || token === undefined) throw new Error(`Bottle space ${index} has no token to ferment`);
  // A hop is never a malt, so it can only be discarded once the contaminant area is full.
  if (beer.contaminant !== null || token === beer.recipe.malts[index]) return 'discard';
  return 'contaminate';
}

/**
 * Ferments the token on bottle space `index`: it's discarded if the
 * contaminant area is already full or it's the malt marked on that space,
 * and otherwise becomes the contaminant.
 */
export function fermentBeer(beer: Beer, index: number): { beer: Beer; discarded: TokenType | null } {
  const token = beer.bottle[index] as TokenType;
  const outcome = fermentOutcome(beer, index);
  const bottle = beer.bottle.map((t, i) => (i === index ? null : t));
  return outcome === 'discard'
    ? { beer: { ...beer, bottle }, discarded: token }
    : { beer: { ...beer, bottle, contaminant: token }, discarded: null };
}

/** How many of `a`'s malts have no partner in `b`, comparing colours as multisets (order doesn't matter). */
export function maltDifferences(a: MaltQuartet, b: MaltQuartet): number {
  const remaining = [...b];
  let differences = 0;
  for (const malt of a) {
    const match = remaining.indexOf(malt);
    if (match === -1) differences++;
    else remaining.splice(match, 1);
  }
  return differences;
}

/**
 * The customer's rating of a beer: by how many malts the recipe differs from
 * their favourite drink, then one step lower if the beer is contaminated
 * (never below Muddled).
 */
export function rateBeer(beer: Beer, customer: Customer): Rating {
  const base = Math.min(maltDifferences(beer.recipe.malts, customer.drink), 3);
  return RATINGS[Math.min(base + (isContaminated(beer) ? 1 : 0), 3)];
}

/** What the customer pays: the recipe's printed amount for the rating, plus their flavour bonus if the recipe has it. */
export function servePayout(beer: Beer, customer: Customer): { rating: Rating; payment: number; bonus: number } {
  const rating = rateBeer(beer, customer);
  const bonus =
    customer.flavourBonus && beer.recipe.flavours.includes(customer.flavourBonus.flavour)
      ? customer.flavourBonus.amount
      : 0;
  return { rating, payment: beer.recipe.payouts[rating] + bonus, bonus };
}

/**
 * A suggested way to pour `tokens` (a Copper column) onto `recipe`'s bottle
 * spaces: as many tokens as possible on the space marked with their own malt,
 * so they ferment away cleanly. Returns the token index for each bottle space.
 */
export function suggestArrangement(tokens: readonly TokenType[], malts: readonly MaltColour[]): number[] {
  const unused = tokens.map((_, i) => i);
  const arrangement: (number | null)[] = malts.map(() => null);
  malts.forEach((malt, space) => {
    const match = unused.find((i) => tokens[i] === malt);
    if (match !== undefined) {
      arrangement[space] = match;
      unused.splice(unused.indexOf(match), 1);
    }
  });
  return arrangement.map((i) => (i === null ? unused.shift()! : i));
}

/** A short name for a recipe, from its colour and malt letters, e.g. "light YYOO". */
export function recipeName(recipe: Recipe): string {
  const letters: Record<MaltColour, string> = { yellow: 'Y', orange: 'O', brown: 'B' };
  return `${recipe.colour} ${recipe.malts.map((malt) => letters[malt]).join('')}`;
}
