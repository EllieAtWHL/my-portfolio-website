// Microbrew's end-of-game scoring (WEB-184), as pure functions.
//
// Loyal customers are the score. The shared reputation card and each
// player's one revealed secret card can each add one more, but only for a
// player who is the single leader for that card: a tie, including 0 - 0,
// gives nobody the bonus. Most customers wins, then most cash, then it's a
// draw ("beer itself is the winner").

import type { Recipe, ReputationCard } from './data';
import type { PlayerIndex, PlayerState } from './game';

/**
 * The recipes a player has "collected" for a flavour card. The rulebook
 * doesn't define it, so it's the recipes they hold at the end: their hand
 * plus the recipes on their bottles (WEB-184's recommendation).
 */
export function collectedRecipes(player: PlayerState): Recipe[] {
  return [...player.recipeHand, ...player.beers.map((beer) => beer.recipe)];
}

/** How far `player` meets a reputation card: loyal customers from its countries, or collected recipes of its flavour. */
export function reputationCount(player: PlayerState, card: ReputationCard): number {
  if (card.type === 'regional') {
    return player.loyalCustomers.filter((customer) => card.countries.includes(customer.country)).length;
  }
  return collectedRecipes(player).filter((recipe) => recipe.flavours.includes(card.flavour)).length;
}

/** The single player who leads for `card`, or null on a tie (0 - 0 included). */
export function soleLeader(players: readonly [PlayerState, PlayerState], card: ReputationCard): PlayerIndex | null {
  const [a, b] = players.map((player) => reputationCount(player, card));
  if (a === b) return null;
  return a > b ? 0 : 1;
}

export interface PlayerScore {
  loyal: number;
  /** +1 if they're the sole leader for the shared reputation card. */
  publicBonus: number;
  /** The secret card they revealed, and +1 if they're its sole leader. */
  secretCard: ReputationCard;
  secretBonus: number;
  total: number;
  cash: number;
}

export interface GameResult {
  scores: [PlayerScore, PlayerScore];
  /** null for a draw. */
  winner: PlayerIndex | null;
  /** What settled it: more loyal customers, more cash after a tie, or neither. */
  decidedBy: 'customers' | 'cash' | 'draw';
}

/** Final scores, given the shared card and the secret card each player revealed. */
export function scoreGame(
  players: readonly [PlayerState, PlayerState],
  publicCard: ReputationCard,
  revealed: readonly [ReputationCard, ReputationCard]
): GameResult {
  const publicLeader = soleLeader(players, publicCard);
  const scores = players.map((player, i) => {
    const publicBonus = publicLeader === i ? 1 : 0;
    const secretBonus = soleLeader(players, revealed[i]) === i ? 1 : 0;
    return {
      loyal: player.loyalCustomers.length,
      publicBonus,
      secretCard: revealed[i],
      secretBonus,
      total: player.loyalCustomers.length + publicBonus + secretBonus,
      cash: player.cash,
    };
  }) as [PlayerScore, PlayerScore];

  const [a, b] = scores;
  if (a.total !== b.total) return { scores, winner: a.total > b.total ? 0 : 1, decidedBy: 'customers' };
  if (a.cash !== b.cash) return { scores, winner: a.cash > b.cash ? 0 : 1, decidedBy: 'cash' };
  return { scores, winner: null, decidedBy: 'draw' };
}
