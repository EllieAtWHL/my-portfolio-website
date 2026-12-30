import {
  fermentBeer,
  fermentOutcome,
  isFullyFermented,
  maltDifferences,
  rateBeer,
  recipeName,
  servePayout,
  suggestArrangement,
  type Beer,
} from '../beer';
import { CUSTOMERS, RECIPES, type Customer, type MaltQuartet, type Recipe, type TokenType } from '../data';

const recipe = (id: string): Recipe => RECIPES.find((r) => r.id === id)!;
const customer = (id: string): Customer => CUSTOMERS.find((c) => c.id === id)!;
const beer = (id: string, bottle: (TokenType | null)[], contaminant: TokenType | null = null): Beer => ({
  recipe: recipe(id),
  bottle,
  contaminant,
});

// recipe-04 is yellow, yellow, brown, brown (medium, spicy).
describe('fermentation', () => {
  it('discards a malt that matches the malt marked on its bottle space', () => {
    const b = beer('recipe-04', ['yellow', 'yellow', 'brown', 'brown']);
    expect(fermentOutcome(b, 2)).toBe('discard');
    expect(fermentBeer(b, 2)).toEqual({
      beer: { ...b, bottle: ['yellow', 'yellow', null, 'brown'] },
      discarded: 'brown',
    });
  });

  it('turns a malt on the wrong space into the contaminant', () => {
    const b = beer('recipe-04', ['brown', 'yellow', 'yellow', 'brown']);
    expect(fermentOutcome(b, 0)).toBe('contaminate');
    expect(fermentBeer(b, 0)).toEqual({
      beer: { ...b, bottle: [null, 'yellow', 'yellow', 'brown'], contaminant: 'brown' },
      discarded: null,
    });
  });

  it('always contaminates with a hop while the contaminant area is empty', () => {
    expect(fermentOutcome(beer('recipe-04', ['hops', 'yellow', 'brown', 'brown']), 0)).toBe('contaminate');
  });

  it('discards anything, hops included, once the contaminant area is full', () => {
    const b = beer('recipe-04', ['hops', 'brown', 'brown', 'brown'], 'orange');
    expect(fermentOutcome(b, 0)).toBe('discard');
    expect(fermentOutcome(b, 1)).toBe('discard');
    expect(fermentBeer(b, 0).discarded).toBe('hops');
    expect(fermentBeer(b, 0).beer.contaminant).toBe('orange');
  });

  it('refuses to ferment an empty bottle space', () => {
    expect(() => fermentOutcome(beer('recipe-04', [null, 'yellow', 'brown', 'brown']), 0)).toThrow(/no token/);
  });

  it('is fully fermented once only the contaminant area holds a token', () => {
    expect(isFullyFermented(beer('recipe-04', [null, null, null, null], 'hops'))).toBe(true);
    expect(isFullyFermented(beer('recipe-04', [null, null, 'brown', null]))).toBe(false);
  });
});

describe('rating', () => {
  const q = (...malts: MaltQuartet) => malts;

  it('compares malt colours as multisets, ignoring order', () => {
    expect(maltDifferences(q('yellow', 'orange', 'orange', 'brown'), q('orange', 'brown', 'yellow', 'orange'))).toBe(0);
    expect(maltDifferences(q('yellow', 'yellow', 'yellow', 'yellow'), q('yellow', 'yellow', 'yellow', 'orange'))).toBe(
      1
    );
    expect(maltDifferences(q('yellow', 'yellow', 'orange', 'orange'), q('brown', 'brown', 'orange', 'orange'))).toBe(2);
    expect(maltDifferences(q('yellow', 'yellow', 'yellow', 'yellow'), q('brown', 'brown', 'brown', 'brown'))).toBe(4);
  });

  it('rates by how many malts differ: Perfect, Smooth, Rough, then Muddled for three or more', () => {
    const fermented = (id: string) => beer(id, [null, null, null, null]);
    // Tokyo Extra Dry Lager drinks orange x4.
    const tokyo = customer('tokyo-extra-dry-lager');
    expect(rateBeer(fermented('recipe-10'), tokyo)).toBe('perfect'); // oooo
    expect(rateBeer(fermented('recipe-02'), tokyo)).toBe('smooth'); // yooo
    expect(rateBeer(fermented('recipe-07'), tokyo)).toBe('rough'); // yyoo
    expect(rateBeer(fermented('recipe-05'), tokyo)).toBe('muddled'); // yyyo
    expect(rateBeer(fermented('recipe-15'), tokyo)).toBe('muddled'); // yyyy
  });

  it('lowers the rating one more step for a contaminated beer, never below Muddled', () => {
    const tokyo = customer('tokyo-extra-dry-lager');
    expect(rateBeer(beer('recipe-10', [null, null, null, null], 'hops'), tokyo)).toBe('smooth');
    expect(rateBeer(beer('recipe-07', [null, null, null, null], 'hops'), tokyo)).toBe('muddled');
    expect(rateBeer(beer('recipe-15', [null, null, null, null], 'hops'), tokyo)).toBe('muddled');
  });

  it("pays the recipe's printed amount for the rating, plus the customer's flavour bonus if the recipe has it", () => {
    // India Pale Ale: yyyo, +$2 for malty. recipe-05 is yyyo, sweet and malty: Perfect $3.
    expect(servePayout(beer('recipe-05', [null, null, null, null]), customer('india-pale-ale'))).toEqual({
      rating: 'perfect',
      payment: 5,
      bonus: 2,
    });
    // recipe-15 (yyyy, spicy) has no malty icon: Smooth $5, no bonus.
    expect(servePayout(beer('recipe-15', [null, null, null, null]), customer('india-pale-ale'))).toEqual({
      rating: 'smooth',
      payment: 5,
      bonus: 0,
    });
  });
});

describe('suggestArrangement', () => {
  it('puts as many tokens as possible on the space marked with their own malt', () => {
    // recipe-04: y, y, b, b. Column (bottom-up): b, y, hops, y.
    expect(suggestArrangement(['brown', 'yellow', 'hops', 'yellow'], recipe('recipe-04').malts)).toEqual([1, 3, 0, 2]);
  });

  it('uses every token exactly once', () => {
    const arrangement = suggestArrangement(['hops', 'hops', 'orange', 'orange'], recipe('recipe-04').malts);
    expect([...arrangement].sort()).toEqual([0, 1, 2, 3]);
  });
});

it('names a recipe by its colour and malt letters', () => {
  expect(recipeName(recipe('recipe-04'))).toBe('medium YYBB');
});
