import { CUSTOMERS, RECIPES, REPUTATION_CARDS, type ReputationCard } from '../data';
import type { PlayerState } from '../game';
import { collectedRecipes, reputationCount, scoreGame, soleLeader } from '../scoring';

const customer = (id: string) => CUSTOMERS.find((c) => c.id === id)!;
const recipe = (n: number) => RECIPES.find((r) => r.id === `recipe-${String(n).padStart(2, '0')}`)!;
const card = (id: string) => REPUTATION_CARDS.find((c) => c.id === id)!;

const malty = card('reputation-2');
const spicy = card('reputation-1');
const jamaicaUsa = card('reputation-4');
const germanyBelgiumCzechia = card('reputation-7');

function player(changes: Partial<PlayerState> = {}): PlayerState {
  return {
    name: 'Player',
    copper: [],
    cash: 0,
    brewers: 2,
    readyBrewers: 2,
    recipeHand: [],
    loyalCustomers: [],
    reputation: [],
    revealedReputation: null,
    beers: [],
    upgraded: false,
    ...changes,
  };
}

describe('reputationCount', () => {
  it("counts a regional card's loyal customers from its countries", () => {
    const alice = player({
      loyalCustomers: [customer('munich-dark-lager'), customer('oktoberfest-lager'), customer('india-pale-ale')],
    });
    expect(reputationCount(alice, germanyBelgiumCzechia)).toBe(2);
    expect(reputationCount(alice, jamaicaUsa)).toBe(0);
  });

  it("counts a flavour card's collected recipes: the hand plus the recipes on bottles", () => {
    const alice = player({
      recipeHand: [recipe(2), recipe(4)],
      beers: [{ recipe: recipe(13), bottle: [null, null, null, null], contaminant: null }],
    });
    expect(collectedRecipes(alice).map((r) => r.id)).toEqual(['recipe-02', 'recipe-04', 'recipe-13']);
    expect(reputationCount(alice, malty)).toBe(2);
    expect(reputationCount(alice, spicy)).toBe(2);
  });
});

describe('soleLeader', () => {
  it('names the single player with the most', () => {
    const players = [player({ recipeHand: [recipe(13)] }), player({ recipeHand: [recipe(13), recipe(14)] })] as const;
    expect(soleLeader(players, malty)).toBe(1);
  });

  it('gives nobody the lead on a tie, including 0 - 0', () => {
    expect(soleLeader([player({ recipeHand: [recipe(13)] }), player({ recipeHand: [recipe(14)] })], malty)).toBeNull();
    expect(soleLeader([player(), player()], jamaicaUsa)).toBeNull();
  });
});

describe('scoreGame', () => {
  const revealedNothing: [ReputationCard, ReputationCard] = [jamaicaUsa, jamaicaUsa];

  it('adds the shared card and the revealed secret card to the loyal customers of their sole leader', () => {
    const alice = player({ loyalCustomers: [customer('american-wheat-ale')], recipeHand: [recipe(13)] });
    const bob = player({ loyalCustomers: [customer('munich-dark-lager'), customer('czech-pilsner')] });
    const result = scoreGame([alice, bob], malty, [jamaicaUsa, germanyBelgiumCzechia]);

    expect(result.scores[0]).toMatchObject({ loyal: 1, publicBonus: 1, secretBonus: 1, total: 3 });
    expect(result.scores[1]).toMatchObject({ loyal: 2, publicBonus: 0, secretBonus: 1, total: 3 });
  });

  it("doesn't score a secret card its revealer only ties on", () => {
    const alice = player({ loyalCustomers: [customer('munich-dark-lager')] });
    const bob = player({ loyalCustomers: [customer('belgian-blonde-ale')] });
    const result = scoreGame([alice, bob], spicy, [germanyBelgiumCzechia, jamaicaUsa]);
    expect(result.scores[0].secretBonus).toBe(0);
  });

  it('only scores the secret card the player revealed', () => {
    // Alice leads on malty, but reveals Jamaica/USA instead.
    const alice = player({ recipeHand: [recipe(13)], reputation: [malty, jamaicaUsa] });
    const result = scoreGame([alice, player()], spicy, revealedNothing);
    expect(result.scores[0]).toMatchObject({ secretCard: jamaicaUsa, secretBonus: 0, total: 0 });
  });

  it('decides on loyal customers including bonuses, then cash, then calls a draw', () => {
    const one = [customer('india-pale-ale')];
    expect(scoreGame([player({ loyalCustomers: one }), player({ cash: 40 })], spicy, revealedNothing)).toMatchObject({
      winner: 0,
      decidedBy: 'customers',
    });
    expect(
      scoreGame(
        [player({ loyalCustomers: one, cash: 3 }), player({ loyalCustomers: one, cash: 5 })],
        spicy,
        revealedNothing
      )
    ).toMatchObject({ winner: 1, decidedBy: 'cash' });
    expect(
      scoreGame(
        [player({ loyalCustomers: one, cash: 5 }), player({ loyalCustomers: one, cash: 5 })],
        spicy,
        revealedNothing
      )
    ).toMatchObject({ winner: null, decidedBy: 'draw' });
  });
});
