// Microbrew game state and pure state transitions. useMicrobrewGame owns the
// state; everything here is a pure function of (state, input) -> new state so
// the rules are testable without React.
//
// Invalid transitions (wrong phase, a card not in hand, ...) throw: the UI only
// ever offers legal choices, so reaching one is a programming error rather
// than something to message the player about.

import {
  COPPER_COLUMNS,
  COPPER_COLUMN_HEIGHT,
  CUSTOMERS,
  PLAYER_COUNT,
  PUBLIC_REPUTATION_CARDS,
  RECIPES,
  REPUTATION_CARDS,
  SECRET_REPUTATION_CARDS_PER_PLAYER,
  SETUP_HOPS_PER_PLAYER,
  STARTING_BREWERS,
  STARTING_CASH,
  MAX_BREWERS,
  TOKEN_COUNTS,
  UPGRADE_TOKENS,
  MAX_CASH,
  type BeerColour,
  type Customer,
  type MaltColour,
  type Recipe,
  type ReputationCard,
  type TokenType,
} from './data';
import { deal, shuffle } from './deck';
import {
  getLegalTargets,
  isLegalSwap,
  sameSlot,
  swapTokens,
  tokenAt,
  type Copper,
  type CopperSlot,
  type CopperToken,
} from './copper';
import {
  BREWMASTER_NEXT,
  emptySpaces,
  jobOf,
  JOB_LABELS,
  type JobId,
  type SpaceId,
  type SpaceOccupancy,
} from './brewery';
import { fermentBeer, isFullyFermented, RATING_LABELS, recipeName, servePayout, type Beer } from './beer';
import { scoreGame, type GameResult } from './scoring';

export type { Beer } from './beer';

export type { Copper, CopperSlot, CopperToken } from './copper';

export type { GameResult, PlayerScore } from './scoring';

/**
 * - `returnRecipe`: the second player has drawn an extra recipe and must choose
 *   one to shuffle back into the deck.
 * - `hopSwap`: `currentPlayer` must swap their setup hop into their Copper
 *   (first player, then second).
 * - `playing`: rounds of a Work phase then a Rest phase. `step` says what the
 *   game is waiting for.
 * - `scoring`: the game is over and `currentPlayer` picks which of their 2
 *   secret reputation cards to reveal (first player, then second).
 * - `finished`: both have revealed; `result` holds the final scores.
 */
export type GamePhase = 'returnRecipe' | 'hopSwap' | 'playing' | 'scoring' | 'finished';

export type PlayerIndex = 0 | 1;

/** Spaces on the Brewmaster's path (Manage -> Flush -> Advertise -> Manage). */
export type BrewmasterSpace = 'manage' | 'flush' | 'advertise';

export interface PlayerState {
  name: string;
  copper: Copper;
  cash: number;
  /** The player's whole crew: 2, or 3 after Hire Staff. */
  brewers: number;
  /** Brewers in the player's Ready Area. The rest are on job spaces. */
  readyBrewers: number;
  /** Secret. Only the colour tier (card back) is public - see getRecipeBacks. */
  recipeHand: Recipe[];
  loyalCustomers: Customer[];
  /** Secret reputation cards. At game end the player reveals one, and only that one can score. */
  reputation: ReputationCard[];
  /** The secret reputation card revealed for scoring; null until then. */
  revealedReputation: ReputationCard | null;
  /** Recipes being bottled and fermented, in the order they were bottled. Public. */
  beers: Beer[];
  /** Bought the Copper Upgrade: the Copper has a 5th column, the side tank. */
  upgraded: boolean;
}

export interface BoardState {
  /**
   * The shared token pool. It's a bag: order is meaningless after setup, so
   * later draws (Mash) draw at random rather than from the front.
   */
  tin: TokenType[];
  customerDeck: Customer[];
  thirstyCustomers: Customer[];
  /**
   * Ids of customers flipped face-down (not thirsty) after a beer they didn't
   * rate Perfect. Thirsty or loyal, they can't be served until Break or the
   * Rest phase flips them back.
   */
  faceDown: string[];
  /** Fermented-away tokens. They go back to the tin only via Flush or a Mash that empties the tin. */
  discard: TokenType[];
  recipeDeck: Recipe[];
  revealedRecipes: Recipe[];
  /** The shared face-up reputation card. The 2 set-aside cards aren't kept anywhere. */
  publicReputation: ReputationCard;
  /** Where the Brewmaster sits. It shares its space with any player's brewer there. */
  brewmaster: BrewmasterSpace;
  /** Whose brewer is on each job space. */
  spaces: SpaceOccupancy;
  /** Near the Manage job: bought via Copper Upgrade and Hire Staff (WEB-183). */
  supply: {
    upgradeTokens: number;
    spareBrewers: [number, number];
  };
}

export interface GameState {
  phase: GamePhase;
  players: [PlayerState, PlayerState];
  firstPlayer: PlayerIndex;
  /** Whose decision the game is waiting on. */
  currentPlayer: PlayerIndex;
  board: BoardState;
  /**
   * A Brew in progress: the brewing player's moving token has made at least
   * one swap and can still swap again. null when no chain is open.
   */
  brew: BrewState | null;
  /** What the game is waiting for while `playing`; null during setup and once finished. */
  step: Step | null;
  /** Starts at 1 when play begins. */
  round: number;
  /** What has happened, newest last, in plain sentences (also read out to screen readers). */
  log: string[];
  /**
   * Set when the last customer leaves the deck: that round finishes, then one
   * more full round is played, and this is its number. null until then.
   */
  finalRound: number | null;
  /** The final scores, once `finished`. */
  result: GameResult | null;
}

/**
 * - `place`: `currentPlayer` must send a ready brewer to a job space.
 * - `job`: `player` is resolving `job`. `space` is null for the Brewmaster's
 *   free out-of-turn Brew, which uses no brewer.
 * - `brewmasterOffer`: `player`'s opponent just sent a brewer to the
 *   Brewmaster's space, so `player` may take a free Brew, or decline.
 * - `returnBrewer`: one of `player`'s brewers in the Brewery comes home, and
 *   they pick which: after a Perfect `serve`, or Manage's Overtime (`manage`,
 *   which can't take back the Manage brewer itself).
 * - `research`: `player` drew recipes with Manage's 3 Recipes and picks one to
 *   reveal and one to keep; the rest are shuffled back.
 * - `ferment`: bottles are fermenting after an action or pass. The owner of
 *   the first beer in `queue` picks which of its tokens ferments.
 */
export type Step =
  | { type: 'place' }
  | { type: 'job'; job: JobId; space: SpaceId | null; player: PlayerIndex }
  | { type: 'brewmasterOffer'; player: PlayerIndex }
  | { type: 'returnBrewer'; player: PlayerIndex; job: 'serve' | 'manage' }
  | { type: 'research'; player: PlayerIndex; drawn: Recipe[] }
  | { type: 'ferment'; queue: FermentTurn[] };

/** A beer waiting for its owner to pick the token that ferments. */
export interface FermentTurn {
  player: PlayerIndex;
  recipeId: string;
}

export interface BrewState {
  /** Where the moving token is now. Only this token may keep swapping. */
  slot: CopperSlot;
  swaps: number;
}

const MALTS: MaltColour[] = ['yellow', 'orange', 'brown'];

export const otherPlayer = (player: PlayerIndex): PlayerIndex => (player === 0 ? 1 : 0);

function buildMaltTin(): TokenType[] {
  return MALTS.flatMap((malt) => Array<TokenType>(TOKEN_COUNTS[malt]).fill(malt));
}

/**
 * Blind-draws a full Copper from the front of `tin`: column by column from the
 * left, bottom-up within each column (the order matters for the Brew puzzle).
 */
function fillCopper(tin: TokenType[]): { copper: Copper; tin: TokenType[] } {
  const copper: Copper = [];
  let remaining = tin;
  for (let column = 0; column < COPPER_COLUMNS; column++) {
    const draw = deal(remaining, COPPER_COLUMN_HEIGHT);
    copper.push(draw.dealt);
    remaining = draw.remaining;
  }
  return { copper, tin: remaining };
}

function newPlayer(name: string, copper: Copper): PlayerState {
  return {
    name,
    copper,
    cash: STARTING_CASH,
    brewers: STARTING_BREWERS,
    readyBrewers: STARTING_BREWERS,
    recipeHand: [],
    loyalCustomers: [],
    reputation: [],
    revealedReputation: null,
    beers: [],
    upgraded: false,
  };
}

/**
 * Deals a new game per the rulebook's Setup section, up to the two
 * player-driven steps (returning a recipe, then the hop swaps).
 *
 * Deviation from the rulebook's order: the first player is chosen before the
 * recipes are dealt, because the recipe step's extra draw goes to the player
 * going second. Random calls happen in this order (tests rely on it): first
 * player, tin shuffle, customer shuffle, recipe shuffle, reputation shuffle.
 */
export function createNewGame(playerOneName: string, playerTwoName: string): GameState {
  const firstPlayer: PlayerIndex = Math.random() < 0.5 ? 0 : 1;
  const secondPlayer = otherPlayer(firstPlayer);

  // Coppers: player one's is drawn first, then player two's.
  const filledOne = fillCopper(shuffle(buildMaltTin()));
  const filledTwo = fillCopper(filledOne.tin);
  const players: [PlayerState, PlayerState] = [
    newPlayer(playerOneName, filledOne.copper),
    newPlayer(playerTwoName, filledTwo.copper),
  ];

  // Customers: 1 loyal each, then 2 thirsty.
  let customerDeck = shuffle(CUSTOMERS);
  for (const player of players) {
    const draw = deal(customerDeck, 1);
    player.loyalCustomers = draw.dealt;
    customerDeck = draw.remaining;
  }
  const thirsty = deal(customerDeck, 2);

  // Recipes: 1 each, reveal 3, then the second player draws 1 extra.
  let recipeDeck = shuffle(RECIPES);
  for (const player of players) {
    const draw = deal(recipeDeck, 1);
    player.recipeHand = draw.dealt;
    recipeDeck = draw.remaining;
  }
  const revealed = deal(recipeDeck, 3);
  const extra = deal(revealed.remaining, 1);
  players[secondPlayer].recipeHand = [...players[secondPlayer].recipeHand, ...extra.dealt];

  // Reputation: 1 public, 2 secret each, the rest set aside unseen.
  const reputation = deal(shuffle(REPUTATION_CARDS), PUBLIC_REPUTATION_CARDS);
  let reputationDeck = reputation.remaining;
  for (const player of players) {
    const draw = deal(reputationDeck, SECRET_REPUTATION_CARDS_PER_PLAYER);
    player.reputation = draw.dealt;
    reputationDeck = draw.remaining;
  }

  return {
    phase: 'returnRecipe',
    players,
    firstPlayer,
    currentPlayer: secondPlayer,
    board: {
      tin: filledTwo.tin,
      customerDeck: thirsty.remaining,
      thirstyCustomers: thirsty.dealt,
      faceDown: [],
      discard: [],
      recipeDeck: extra.remaining,
      revealedRecipes: revealed.dealt,
      publicReputation: reputation.dealt[0],
      brewmaster: 'manage',
      spaces: emptySpaces(),
      supply: {
        upgradeTokens: UPGRADE_TOKENS,
        spareBrewers: [MAX_BREWERS - STARTING_BREWERS, MAX_BREWERS - STARTING_BREWERS],
      },
    },
    brew: null,
    step: null,
    round: 0,
    log: [],
    finalRound: null,
    result: null,
  };
}

function assertPhase(game: GameState, phase: GamePhase) {
  if (game.phase !== phase) {
    throw new Error(`Expected phase '${phase}', but the game is in '${game.phase}'`);
  }
}

function updatePlayer(
  players: GameState['players'],
  index: PlayerIndex,
  update: (player: PlayerState) => PlayerState
): GameState['players'] {
  const next: GameState['players'] = [...players];
  next[index] = update(players[index]);
  return next;
}

/** The second player shuffles one recipe from their hand back into the deck. */
export function returnRecipe(game: GameState, recipeId: string): GameState {
  assertPhase(game, 'returnRecipe');
  const player = game.players[game.currentPlayer];
  const recipe = player.recipeHand.find((card) => card.id === recipeId);
  if (!recipe) {
    throw new Error(`Recipe ${recipeId} is not in ${player.name}'s hand`);
  }

  return {
    ...game,
    phase: 'hopSwap',
    currentPlayer: game.firstPlayer,
    players: updatePlayer(game.players, game.currentPlayer, (p) => ({
      ...p,
      recipeHand: p.recipeHand.filter((card) => card !== recipe),
    })),
    board: { ...game.board, recipeDeck: shuffle([...game.board.recipeDeck, recipe]) },
  };
}

/**
 * The current player replaces the malt at `target` in their own Copper with a
 * hop, returning the malt to the tin. After both players have swapped (first
 * player, then second), the remaining hops go into the tin and play begins.
 */
export function swapSetupHop(game: GameState, target: CopperSlot): GameState {
  assertPhase(game, 'hopSwap');
  const copper = game.players[game.currentPlayer].copper;
  const token = copper[target.column]?.[target.slot];
  if (token === undefined) {
    throw new Error(`No Copper slot at column ${target.column}, slot ${target.slot}`);
  }
  if (token === 'hops' || token === null) {
    throw new Error('The setup hop must replace a malt');
  }

  const players = updatePlayer(game.players, game.currentPlayer, (p) => ({
    ...p,
    copper: p.copper.map((column, c) =>
      c === target.column ? column.map((t, s) => (s === target.slot ? 'hops' : t)) : column
    ),
  }));
  const tin = [...game.board.tin, token];

  const bothSwapped = game.currentPlayer !== game.firstPlayer;
  if (!bothSwapped) {
    return { ...game, players, currentPlayer: otherPlayer(game.currentPlayer), board: { ...game.board, tin } };
  }

  const remainingHops = TOKEN_COUNTS.hops - SETUP_HOPS_PER_PLAYER * PLAYER_COUNT;
  return {
    ...game,
    phase: 'playing',
    players,
    currentPlayer: game.firstPlayer,
    board: { ...game.board, tin: [...tin, ...Array<TokenType>(remainingHops).fill('hops')] },
    step: { type: 'place' },
    round: 1,
    log: [`Round 1 begins. ${players[game.firstPlayer].name} goes first.`],
  };
}

// ---------------------------------------------------------------------------
// The Work phase (WEB-181)
//
// Players alternate single actions: place one ready brewer on a job space, the
// job resolves, all bottles ferment, and the turn passes. A player with no
// ready brewers passes instead (and bottles still ferment). Once neither
// player has a ready brewer, the Rest phase runs and a new round starts.
// ---------------------------------------------------------------------------

const withLog = (game: GameState, ...entries: string[]): GameState => ({ ...game, log: [...game.log, ...entries] });

/** Whose decision the game is waiting on: usually `currentPlayer`, but not during an out-of-turn step. */
export function decidingPlayer(game: GameState): PlayerIndex {
  const step = game.step;
  if (step?.type === 'ferment') return step.queue[0].player;
  return step && 'player' in step ? step.player : game.currentPlayer;
}

/** Whether any token in the Copper has a legal Brew swap. */
export function canBrew(copper: Copper): boolean {
  return copper.some((column, c) => column.some((_, s) => getLegalTargets(copper, { column: c, slot: s }).length > 0));
}

/** The job spaces `player` has a brewer on. */
export function placedSpaces(game: GameState, player: PlayerIndex): SpaceId[] {
  return (Object.keys(game.board.spaces) as SpaceId[]).filter((space) => game.board.spaces[space] === player);
}

/** Copper columns `player` can Bottle from: every slot holds a token. */
export function bottleableColumns(copper: Copper): number[] {
  return copper.flatMap((column, c) => (column.every((token) => token !== null) ? [c] : []));
}

/** Customers `player` can serve: face-up thirsty customers, then their own face-up loyal ones. */
export function servableCustomers(game: GameState, player: PlayerIndex): Customer[] {
  const faceUp = (customer: Customer) => !game.board.faceDown.includes(customer.id);
  return [...game.board.thirstyCustomers.filter(faceUp), ...game.players[player].loyalCustomers.filter(faceUp)];
}

/** Why `player` can't do `job` right now, or null if they can. */
function jobBlock(game: GameState, player: PlayerIndex, job: JobId): string | null {
  const { copper, recipeHand, beers } = game.players[player];
  switch (job) {
    case 'brew':
      return canBrew(copper) ? null : 'No token in your Copper has a legal swap';
    case 'bottle':
      if (recipeHand.length === 0 && game.board.revealedRecipes.length === 0) return 'No recipe to bottle';
      return bottleableColumns(copper).length > 0 ? null : 'No full Copper column to bottle';
    case 'serve':
      if (!beers.some(isFullyFermented)) return 'No fully fermented beer';
      return servableCustomers(game, player).length > 0 ? null : 'No thirsty customer to serve';
    case 'advertise': {
      if (!beers.some((b) => isFullyFermented(b) && !b.contaminant)) return 'No fully fermented, uncontaminated beer';
      if (game.players[player].cash < advertiseCost(game.players[player])) {
        return `Costs $${advertiseCost(game.players[player])} ($4 per loyal customer)`;
      }
      const faceUp = game.board.thirstyCustomers.some((c) => !game.board.faceDown.includes(c.id));
      return faceUp || game.board.customerDeck.length > 0 ? null : 'No thirsty customer to win';
    }
    case 'manage':
      return MANAGE_OPTIONS.some((option) => manageBlock(game, player, option) === null)
        ? null
        : "You can't afford or use any Manage option";
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Mash, Flush, Advertise, Manage and Break (WEB-183)
// ---------------------------------------------------------------------------

/** Advertise costs $4 per loyal customer the player has. */
export const advertiseCost = (player: PlayerState): number => 4 * player.loyalCustomers.length;

export type ManageOption = 'overtime' | 'research' | 'hireStaff' | 'upgrade';

export const MANAGE_OPTIONS: readonly ManageOption[] = ['overtime', 'research', 'hireStaff', 'upgrade'];

/** As printed on the 2-player Brewery card. (The rulebook's table swaps the last two prices.) */
export const MANAGE_COSTS: Record<ManageOption, number> = { overtime: 1, research: 2, hireStaff: 3, upgrade: 4 };

export const MANAGE_LABELS: Record<ManageOption, string> = {
  overtime: 'Overtime',
  research: '3 Recipes',
  hireStaff: 'Hire Staff',
  upgrade: 'Copper Upgrade',
};

/** Why `player` can't take this Manage option now, or null if they can. */
export function manageBlock(game: GameState, player: PlayerIndex, option: ManageOption): string | null {
  const state = game.players[player];
  if (state.cash < MANAGE_COSTS[option]) return `Costs $${MANAGE_COSTS[option]}`;
  switch (option) {
    case 'overtime':
      // Another brewer of theirs must be out: the Manage brewer itself can't come back.
      return placedSpaces(game, player).some((space) => space !== 'manage') ? null : 'No other brewer to take back';
    case 'research':
      return game.board.recipeDeck.length > 0 ? null : 'The recipe deck is empty';
    case 'hireStaff':
      return game.board.supply.spareBrewers[player] > 0 ? null : 'Already hired';
    case 'upgrade':
      if (state.upgraded) return 'Already upgraded';
      return game.board.supply.upgradeTokens > 0 ? null : 'No Upgrade tokens left';
  }
}

/** Draws one token at random from the tin (it's a bag), or null if it's empty. */
function drawFromTin(tin: TokenType[]): { token: TokenType | null; tin: TokenType[] } {
  if (tin.length === 0) return { token: null, tin };
  const index = Math.floor(Math.random() * tin.length);
  return { token: tin[index], tin: [...tin.slice(0, index), ...tin.slice(index + 1)] };
}

/**
 * Mash: fills every empty Copper slot (the side tank too) by blind draw,
 * column by column from the left, bottom-up. If the tin runs out, the discard
 * pile goes back in and filling carries on.
 */
function mash(game: GameState, player: PlayerIndex): GameState {
  let { tin, discard } = game.board;
  let refilled = false;
  let drawn = 0;
  const copper = game.players[player].copper.map((column) =>
    column.map((token) => {
      if (token !== null) return token;
      if (tin.length === 0 && discard.length > 0) {
        tin = [...discard];
        discard = [];
        refilled = true;
      }
      const draw = drawFromTin(tin);
      tin = draw.tin;
      if (draw.token) drawn++;
      return draw.token;
    })
  );
  const name = game.players[player].name;
  return withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({ ...p, copper })),
      board: { ...game.board, tin, discard },
    },
    ...(refilled ? ['The tin ran out, so the discarded tokens go back in.'] : []),
    drawn === 0
      ? `${name}'s Copper is already full.`
      : `${name} mashes ${drawn} ${drawn === 1 ? 'token' : 'tokens'} into their Copper.`
  );
}

/** Break: $1 from the vending machines, and every customer is thirsty again. */
function takeBreak(game: GameState, player: PlayerIndex): GameState {
  const flipped = game.board.faceDown.length;
  return withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({ ...p, cash: Math.min(p.cash + 1, MAX_CASH) })),
      board: { ...game.board, faceDown: [] },
    },
    `${game.players[player].name} takes a break and earns $1.${flipped > 0 ? ' Every customer is thirsty again.' : ''}`
  );
}

/** Puts every discarded token back in the tin. */
function emptyDiscardIntoTin(game: GameState): GameState {
  if (game.board.discard.length === 0) return game;
  return { ...game, board: { ...game.board, tin: [...game.board.tin, ...game.board.discard], discard: [] } };
}

/** Malts in the tin, by colour: what Flush can swap hops for. */
export function tinMalts(game: GameState): Record<MaltColour, number> {
  const counts: Record<MaltColour, number> = { yellow: 0, orange: 0, brown: 0 };
  for (const token of game.board.tin) if (token !== 'hops') counts[token]++;
  return counts;
}

/** Copper slots holding a hop. */
export function hopSlots(copper: Copper): CopperSlot[] {
  return copper.flatMap((column, c) =>
    column.flatMap((token, s) => (token === 'hops' ? [{ column: c, slot: s }] : []))
  );
}

/**
 * Flush, second half (the discards went back in the tin when the brewer was
 * placed): swap any of the hops in the Copper for malts chosen from the tin.
 * An empty list keeps every hop.
 */
export function flush(game: GameState, swaps: { slot: CopperSlot; malt: MaltColour }[]): GameState {
  const { player } = assertJob(game, 'flush');
  let { copper } = game.players[player];
  let tin = [...game.board.tin];
  for (const { slot, malt } of swaps) {
    if (tokenAt(copper, slot) !== 'hops') throw new Error(`No hop at column ${slot.column}, slot ${slot.slot}`);
    const index = tin.indexOf(malt);
    if (index === -1) throw new Error(`No ${malt} malt left in the tin`);
    tin = [...tin.slice(0, index), ...tin.slice(index + 1), 'hops'];
    copper = copper.map((column, c) =>
      c === slot.column ? column.map((t, s) => (s === slot.slot ? malt : t)) : column
    );
  }
  const name = game.players[player].name;
  return finishJob(
    withLog(
      {
        ...game,
        players: updatePlayer(game.players, player, (p) => ({ ...p, copper })),
        board: { ...game.board, tin },
      },
      swaps.length === 0
        ? `${name} keeps their hops.`
        : `${name} swaps ${swaps.length} ${swaps.length === 1 ? 'hop' : 'hops'} for malts from the tin.`
    )
  );
}

/**
 * Advertise, second half (the brewer's owner has paid and a new customer was
 * drawn when the brewer was placed): win the face-up thirsty customer
 * `customerId` with the fully fermented, uncontaminated beer `recipeId`. No
 * tasting and no payment; the recipe goes back to the hand.
 */
export function advertise(game: GameState, recipeId: string, customerId: string): GameState {
  const { player } = assertJob(game, 'advertise');
  const beer = findBeer(game, player, recipeId);
  if (!isFullyFermented(beer) || beer.contaminant) {
    throw new Error(`The ${recipeName(beer.recipe)} must be fully fermented and uncontaminated to Advertise`);
  }
  const customer = game.board.thirstyCustomers.find((c) => c.id === customerId && !game.board.faceDown.includes(c.id));
  if (!customer) throw new Error(`${customerId} isn't a thirsty customer`);
  const name = game.players[player].name;
  const won = withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({
        ...p,
        beers: p.beers.filter((b) => b !== beer),
        recipeHand: [...p.recipeHand, beer.recipe],
        loyalCustomers: [...p.loyalCustomers, customer],
      })),
      board: { ...game.board, thirstyCustomers: game.board.thirstyCustomers.filter((c) => c !== customer) },
    },
    `${name} advertises the ${recipeName(beer.recipe)}: ${customer.name} becomes their loyal customer.`
  );
  return allCustomersLoyal(won) ? endGame(won, 'Every customer is loyal.') : finishJob(won);
}

/**
 * Draws the top customer into the Thirsty Customers, if the deck has one.
 * Drawing the last one starts the end: this round finishes, then one more.
 */
function drawCustomer(game: GameState): GameState {
  if (game.board.customerDeck.length === 0) return game;
  const [customer, ...customerDeck] = game.board.customerDeck;
  const drawn = withLog(
    { ...game, board: { ...game.board, customerDeck, thirstyCustomers: [...game.board.thirstyCustomers, customer] } },
    `${customer.name} arrives, thirsty.`
  );
  if (customerDeck.length > 0 || game.finalRound !== null) return drawn;
  const finalRound = game.round + 1;
  return withLog(
    { ...drawn, finalRound },
    `That was the last customer in the deck: round ${finalRound} will be the final round.`
  );
}

/** Draws the top recipe into the revealed recipes, if the deck has one. */
function revealRecipe(game: GameState): GameState {
  if (game.board.recipeDeck.length === 0) return game;
  const [recipe, ...recipeDeck] = game.board.recipeDeck;
  return withLog(
    { ...game, board: { ...game.board, recipeDeck, revealedRecipes: [...game.board.revealedRecipes, recipe] } },
    `A ${recipeName(recipe)} recipe is revealed.`
  );
}

// ---------------------------------------------------------------------------
// The end of the game and scoring (WEB-184)
// ---------------------------------------------------------------------------

/** Every customer is loyal to someone, which ends the game at once. */
function allCustomersLoyal(game: GameState): boolean {
  return game.players.reduce((sum, p) => sum + p.loyalCustomers.length, 0) === CUSTOMERS.length;
}

/** The game is over: each player now reveals one secret reputation card, first player first. */
function endGame(game: GameState, reason: string): GameState {
  return withLog(
    { ...game, phase: 'scoring', step: null, brew: null, currentPlayer: game.firstPlayer },
    `${reason} The game is over.`,
    `${game.players[game.firstPlayer].name}, reveal one of your secret reputation cards.`
  );
}

/**
 * Scoring: `currentPlayer` reveals the secret reputation card `cardId`; the
 * other is discarded and never scores. Once both have revealed, the game is
 * scored and finished.
 */
export function revealReputation(game: GameState, cardId: string): GameState {
  assertPhase(game, 'scoring');
  const player = game.currentPlayer;
  const card = game.players[player].reputation.find((c) => c.id === cardId);
  if (!card) throw new Error(`${cardId} isn't one of ${game.players[player].name}'s reputation cards`);
  const revealed = withLog(
    { ...game, players: updatePlayer(game.players, player, (p) => ({ ...p, revealedReputation: card })) },
    `${game.players[player].name} reveals ${describeReputation(card)}.`
  );
  const next = otherPlayer(player);
  if (!revealed.players[next].revealedReputation) {
    return withLog(
      { ...revealed, currentPlayer: next },
      `${revealed.players[next].name}, reveal one of your secret reputation cards.`
    );
  }

  const [one, two] = revealed.players;
  const result = scoreGame(revealed.players, revealed.board.publicReputation, [
    one.revealedReputation as ReputationCard,
    two.revealedReputation as ReputationCard,
  ]);
  const totals = `${one.name} ${result.scores[0].total}, ${two.name} ${result.scores[1].total}`;
  const outcome =
    result.winner === null
      ? `Final score ${totals}, and the same cash: beer itself is the winner. It's a draw.`
      : `Final score ${totals}. ${revealed.players[result.winner].name} wins${result.decidedBy === 'cash' ? ' on cash' : ''}!`;
  return withLog({ ...revealed, phase: 'finished', result }, outcome);
}

/** A reputation card in words, e.g. "the spicy card" or "the Jamaica and USA card". */
export function describeReputation(card: ReputationCard): string {
  if (card.type === 'flavour') return `the ${card.flavour} card`;
  const countries = card.countries;
  return `the ${countries.length > 1 ? `${countries.slice(0, -1).join(', ')} and ${countries.at(-1)}` : countries[0]} card`;
}

/** Manage: pays for one option and applies it. Overtime and 3 Recipes then need the player's pick. */
export function manage(game: GameState, option: ManageOption): GameState {
  const { player } = assertJob(game, 'manage');
  const block = manageBlock(game, player, option);
  if (block) throw new Error(`Can't take ${MANAGE_LABELS[option]}: ${block}`);
  const name = game.players[player].name;
  let next = withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({ ...p, cash: p.cash - MANAGE_COSTS[option] })),
    },
    `${name} pays $${MANAGE_COSTS[option]} for ${MANAGE_LABELS[option]}.`
  );
  switch (option) {
    case 'overtime': {
      const others = placedSpaces(next, player).filter((space) => space !== 'manage');
      if (others.length === 1) return finishJob(returnBrewerFrom(next, player, others[0]));
      return { ...next, step: { type: 'returnBrewer', player, job: 'manage' } };
    }
    case 'research': {
      const draw = deal(next.board.recipeDeck, Math.min(3, next.board.recipeDeck.length));
      next = { ...next, board: { ...next.board, recipeDeck: draw.remaining } };
      return { ...next, step: { type: 'research', player, drawn: draw.dealt } };
    }
    case 'hireStaff': {
      const spareBrewers: [number, number] = [...next.board.supply.spareBrewers];
      spareBrewers[player]--;
      return finishJob(
        withLog(
          {
            ...next,
            players: updatePlayer(next.players, player, (p) => ({
              ...p,
              brewers: p.brewers + 1,
              readyBrewers: p.readyBrewers + 1,
            })),
            board: { ...next.board, supply: { ...next.board.supply, spareBrewers } },
          },
          `${name}'s third brewer joins the crew, ready to work.`
        )
      );
    }
    case 'upgrade':
      return finishJob(
        withLog(
          {
            ...next,
            players: updatePlayer(next.players, player, (p) => ({
              ...p,
              upgraded: true,
              copper: [...p.copper, Array<CopperToken>(COPPER_COLUMN_HEIGHT).fill(null)],
            })),
            board: {
              ...next.board,
              supply: { ...next.board.supply, upgradeTokens: next.board.supply.upgradeTokens - 1 },
            },
          },
          `${name} upgrades their Copper: the side tank is open, empty until their next Mash.`
        )
      );
  }
}

/**
 * 3 Recipes: of the drawn recipes, `revealId` joins the revealed recipes and
 * `keepId` goes into the hand; any other is shuffled back into the deck. With
 * fewer than 2 drawn, the one card can go either way (pass null for the other).
 */
export function chooseResearch(game: GameState, revealId: string | null, keepId: string | null): GameState {
  const step = game.step;
  if (step?.type !== 'research') throw new Error('No recipes were drawn to choose from');
  const reveal = step.drawn.find((r) => r.id === revealId) ?? null;
  const keep = step.drawn.find((r) => r.id === keepId) ?? null;
  const needed = Math.min(step.drawn.length, 2);
  if ((revealId !== null && !reveal) || (keepId !== null && !keep) || (reveal && reveal === keep)) {
    throw new Error('Pick different recipes from the ones drawn');
  }
  if ([reveal, keep].filter(Boolean).length !== needed) {
    throw new Error(`Pick ${needed === 2 ? 'one recipe to reveal and one to keep' : 'where the recipe goes'}`);
  }
  const rest = step.drawn.filter((r) => r !== reveal && r !== keep);
  const name = game.players[step.player].name;
  const chosen: GameState = withLog(
    {
      ...game,
      players: updatePlayer(game.players, step.player, (p) => ({
        ...p,
        recipeHand: keep ? [...p.recipeHand, keep] : p.recipeHand,
      })),
      board: {
        ...game.board,
        revealedRecipes: reveal ? [...game.board.revealedRecipes, reveal] : game.board.revealedRecipes,
        recipeDeck: rest.length > 0 ? shuffle([...game.board.recipeDeck, ...rest]) : game.board.recipeDeck,
      },
      step: { type: 'job', job: 'manage', space: 'manage', player: step.player },
    },
    `${name} ${[reveal && `reveals a ${recipeName(reveal)}`, keep && 'keeps a recipe'].filter(Boolean).join(' and ')}${rest.length > 0 ? ', and shuffles the other back' : ''}.`
  );
  return finishJob(chosen);
}

/**
 * Why the current player can't send a brewer to `space` right now, or null if
 * they can. The UI shows this as the reason a job space is disabled.
 */
export function getPlacementBlock(game: GameState, space: SpaceId): string | null {
  if (game.phase !== 'playing' || game.step?.type !== 'place') return 'Not the time to place a brewer';
  const player = game.currentPlayer;
  if (game.players[player].readyBrewers === 0) return 'No ready brewers';
  if (game.board.spaces[space] === player) return 'You already have a brewer here';
  return jobBlock(game, player, jobOf(space));
}

/**
 * The current player sends a ready brewer to `space`. An opponent's brewer
 * already there is displaced back to their Ready Area, so they can use it
 * again this Work phase. You can never replace your own brewer.
 */
export function placeBrewer(game: GameState, space: SpaceId): GameState {
  const block = getPlacementBlock(game, space);
  if (block) throw new Error(`Can't place a brewer on ${space}: ${block}`);

  const player = game.currentPlayer;
  const opponent = otherPlayer(player);
  const job = jobOf(space);
  const displaced = game.board.spaces[space] === opponent;

  let players = updatePlayer(game.players, player, (p) => ({ ...p, readyBrewers: p.readyBrewers - 1 }));
  if (displaced) {
    players = updatePlayer(players, opponent, (p) => ({ ...p, readyBrewers: p.readyBrewers + 1 }));
  }
  const name = game.players[player].name;
  const next = withLog(
    {
      ...game,
      players,
      board: { ...game.board, spaces: { ...game.board.spaces, [space]: player } },
    },
    displaced
      ? `${name} sends a brewer to ${JOB_LABELS[job]}, sending ${game.players[opponent].name}'s brewer back to their Ready Area.`
      : `${name} sends a brewer to ${JOB_LABELS[job]}.`
  );
  return startJob(next, job, space, player);
}

/** Puts the game into the `job` step and resolves whatever needs no player choice. */
function startJob(game: GameState, job: JobId, space: SpaceId | null, player: PlayerIndex): GameState {
  const started: GameState = { ...game, step: { type: 'job', job, space, player } };
  switch (job) {
    case 'brew':
    case 'bottle':
    case 'serve':
    case 'manage':
      // Waiting on the player's choices: brewSwap / endBrew, bottle, serve, manage.
      return started;
    case 'mash':
      return finishJob(mash(started, player));
    case 'break':
      return finishJob(takeBreak(started, player));
    case 'flush': {
      const returned = started.board.discard.length;
      const flushed =
        returned > 0
          ? withLog(emptyDiscardIntoTin(started), `${returned} discarded tokens go back in the tin.`)
          : started;
      // Nothing to choose without a hop in the Copper or a malt in the tin.
      const malts = tinMalts(flushed);
      const canSwap = hopSlots(game.players[player].copper).length > 0 && malts.yellow + malts.orange + malts.brown > 0;
      return canSwap ? flushed : finishJob(flushed);
    }
    case 'advertise': {
      const cost = advertiseCost(game.players[player]);
      const paid = withLog(
        { ...started, players: updatePlayer(started.players, player, (p) => ({ ...p, cash: p.cash - cost })) },
        `${game.players[player].name} pays $${cost} to Advertise.`
      );
      return drawCustomer(paid);
    }
  }
}

/**
 * The job in `game.step` is done. If its brewer went to the Brewmaster's
 * space, the opponent may now take a free Brew; otherwise the action ends.
 */
function finishJob(game: GameState): GameState {
  const step = game.step;
  if (step?.type !== 'job') throw new Error('No job is being resolved');
  const opponent = otherPlayer(step.player);
  if (step.space !== null && step.space === game.board.brewmaster && canBrew(game.players[opponent].copper)) {
    return { ...game, step: { type: 'brewmasterOffer', player: opponent } };
  }
  return endAction({ ...game, step: null });
}

/**
 * After a brewer was sent to the Brewmaster's space, the opponent accepts a
 * free out-of-turn Brew (no brewer needed) or declines it.
 */
export function answerBrewmasterOffer(game: GameState, accept: boolean): GameState {
  const step = game.step;
  if (step?.type !== 'brewmasterOffer') throw new Error('There is no Brewmaster offer to answer');
  const name = game.players[step.player].name;
  if (!accept) {
    return endAction(withLog({ ...game, step: null }, `${name} declines the Brewmaster's free Brew.`));
  }
  return startJob(withLog(game, `${name} takes the Brewmaster's free Brew.`), 'brew', null, step.player);
}

/** An action (or pass) is over: bottles ferment, then the turn passes. */
function endAction(game: GameState): GameState {
  return startFerment(game);
}

// ---------------------------------------------------------------------------
// Fermentation (WEB-182)
//
// After every action or pass, every beer with tokens left on its bottle
// spaces ferments one token, including a beer bottled this action. The owner
// picks the token (the turn player's beers first). A beer with a single token
// left has no choice to make, so it ferments by itself.
// ---------------------------------------------------------------------------

function findBeer(game: GameState, player: PlayerIndex, recipeId: string): Beer {
  const beer = game.players[player].beers.find((b) => b.recipe.id === recipeId);
  if (!beer) throw new Error(`${game.players[player].name} has no beer from ${recipeId}`);
  return beer;
}

/** Ferments the token on bottle space `index` of `player`'s beer, discarding or contaminating it. */
function fermentToken(game: GameState, player: PlayerIndex, recipeId: string, index: number): GameState {
  const before = findBeer(game, player, recipeId);
  const token = TOKEN_NAMES[before.bottle[index] ?? 'hops'];
  const { beer, discarded } = fermentBeer(before, index);
  const owner = game.players[player].name;
  const done = isFullyFermented(beer) ? ' It is ready to serve.' : '';
  return withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({
        ...p,
        beers: p.beers.map((b) => (b.recipe.id === recipeId ? beer : b)),
      })),
      board: discarded ? { ...game.board, discard: [...game.board.discard, discarded] } : game.board,
    },
    discarded
      ? `${owner}'s ${recipeName(beer.recipe)} ferments: a ${token} is discarded.${done}`
      : `${owner}'s ${recipeName(beer.recipe)} ferments: a ${token} contaminates it.${done}`
  );
}

/** Ferments every beer that has no choice to make, then asks the owners of the rest, or passes the turn. */
function continueFerment(game: GameState, queue: FermentTurn[]): GameState {
  let next = game;
  const remaining: FermentTurn[] = [];
  for (const turn of queue) {
    const beer = findBeer(next, turn.player, turn.recipeId);
    const tokens = beer.bottle.flatMap((token, i) => (token === null ? [] : [i]));
    if (tokens.length === 1) next = fermentToken(next, turn.player, turn.recipeId, tokens[0]);
    else remaining.push(turn);
  }
  if (remaining.length > 0) return { ...next, step: { type: 'ferment', queue: remaining } };
  return advanceTurn({ ...next, step: null });
}

function startFerment(game: GameState): GameState {
  const order = [game.currentPlayer, otherPlayer(game.currentPlayer)];
  const queue = order.flatMap((player) =>
    game.players[player].beers
      .filter((beer) => !isFullyFermented(beer))
      .map((beer) => ({ player, recipeId: beer.recipe.id }))
  );
  return continueFerment(game, queue);
}

/** The owner of the next beer in the fermentation queue picks the token on bottle space `index`. */
export function chooseFermentToken(game: GameState, index: number): GameState {
  const step = game.step;
  if (step?.type !== 'ferment') throw new Error('Nothing is fermenting');
  const [turn, ...rest] = step.queue;
  return continueFerment(fermentToken(game, turn.player, turn.recipeId, index), rest);
}

// ---------------------------------------------------------------------------
// Bottle and Serve (WEB-182)
// ---------------------------------------------------------------------------

const TOKEN_NAMES: Record<TokenType, string> = {
  yellow: 'light malt',
  orange: 'medium malt',
  brown: 'dark malt',
  hops: 'hop',
};

/** The job step for `job`, or throws. */
function assertJob(game: GameState, job: JobId): { player: PlayerIndex } {
  assertPhase(game, 'playing');
  const step = game.step;
  if (step?.type !== 'job' || step.job !== job) throw new Error(`No ${JOB_LABELS[job]} is being taken`);
  return { player: step.player };
}

/**
 * Bottle: pours every token in Copper `column` onto the recipe `recipeId`
 * (from the player's hand or the revealed recipes), leaving the column empty.
 * `arrangement[i]` is the column slot whose token goes on bottle space `i`.
 */
export function bottle(game: GameState, recipeId: string, column: number, arrangement: number[]): GameState {
  const { player } = assertJob(game, 'bottle');
  const state = game.players[player];
  const fromHand = state.recipeHand.find((r) => r.id === recipeId);
  const recipe = fromHand ?? game.board.revealedRecipes.find((r) => r.id === recipeId);
  if (!recipe) throw new Error(`Recipe ${recipeId} is neither in ${state.name}'s hand nor revealed`);
  if (!bottleableColumns(state.copper).includes(column)) throw new Error(`Column ${column} isn't a full Copper column`);
  const tokens = state.copper[column] as TokenType[];
  const valid =
    arrangement.length === recipe.malts.length &&
    new Set(arrangement).size === arrangement.length &&
    arrangement.every((i) => Number.isInteger(i) && i >= 0 && i < tokens.length);
  if (!valid || tokens.length !== recipe.malts.length) {
    throw new Error("The arrangement must put each of the column's tokens on one bottle space");
  }

  const beer: Beer = { recipe, bottle: arrangement.map((i) => tokens[i]), contaminant: null };
  const bottled = withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({
        ...p,
        copper: p.copper.map((col, c) => (c === column ? col.map(() => null) : col)),
        recipeHand: p.recipeHand.filter((r) => r !== recipe),
        beers: [...p.beers, beer],
      })),
      board: fromHand
        ? game.board
        : { ...game.board, revealedRecipes: game.board.revealedRecipes.filter((r) => r !== recipe) },
    },
    `${state.name} bottles a ${recipeName(recipe)}${fromHand ? '' : ' from the revealed recipes'}.`
  );
  return finishJob(bottled);
}

/**
 * Serve: `customerId` (a face-up thirsty customer, or one of the player's own
 * face-up loyal customers) drinks the fully fermented beer from `recipeId`
 * and pays for it. Perfect wins a loyal customer and a brewer back; anything
 * else leaves the customer face-down. The recipe goes back to the hand, and
 * a contaminant goes to the discard pile.
 */
export function serve(game: GameState, recipeId: string, customerId: string): GameState {
  const { player } = assertJob(game, 'serve');
  const state = game.players[player];
  const beer = findBeer(game, player, recipeId);
  if (!isFullyFermented(beer)) throw new Error(`The ${recipeName(beer.recipe)} isn't fully fermented yet`);
  const customer = servableCustomers(game, player).find((c) => c.id === customerId);
  if (!customer) throw new Error(`${customerId} can't be served by ${state.name}`);

  const { rating, payment, bonus } = servePayout(beer, customer);
  const perfect = rating === 'perfect';
  const alreadyLoyal = state.loyalCustomers.includes(customer);
  const served: GameState = withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({
        ...p,
        cash: Math.min(p.cash + payment, MAX_CASH),
        beers: p.beers.filter((b) => b !== beer),
        recipeHand: [...p.recipeHand, beer.recipe],
        loyalCustomers: perfect && !alreadyLoyal ? [...p.loyalCustomers, customer] : p.loyalCustomers,
      })),
      board: {
        ...game.board,
        // The rulebook doesn't say where a served beer's contaminant goes. It's
        // a token that has left the bottle, like any that ferment away, so it
        // joins them in the discard pile (back in the tin at the next Flush).
        discard: beer.contaminant ? [...game.board.discard, beer.contaminant] : game.board.discard,
        thirstyCustomers:
          perfect && !alreadyLoyal
            ? game.board.thirstyCustomers.filter((c) => c !== customer)
            : game.board.thirstyCustomers,
        faceDown: perfect ? game.board.faceDown : [...game.board.faceDown, customer.id],
      },
    },
    `${state.name} serves the ${recipeName(beer.recipe)} to ${customer.name}: ${RATING_LABELS[rating]}. They pay $${payment}${bonus ? ` (including a $${bonus} flavour bonus)` : ''}.`,
    perfect
      ? alreadyLoyal
        ? `${customer.name} loved it.`
        : `${customer.name} becomes ${state.name}'s loyal customer.`
      : `${customer.name} isn't thirsty any more.`
  );
  if (!perfect) return finishJob(served);
  if (allCustomersLoyal(served)) return endGame(served, 'Every customer is loyal.');

  const placed = placedSpaces(served, player);
  if (placed.length === 1) return finishJob(returnBrewerFrom(served, player, placed[0]));
  return { ...served, step: { type: 'returnBrewer', player, job: 'serve' } };
}

function returnBrewerFrom(game: GameState, player: PlayerIndex, space: SpaceId): GameState {
  return withLog(
    {
      ...game,
      players: updatePlayer(game.players, player, (p) => ({ ...p, readyBrewers: p.readyBrewers + 1 })),
      board: { ...game.board, spaces: { ...game.board.spaces, [space]: null } },
    },
    `${game.players[player].name}'s brewer on ${JOB_LABELS[jobOf(space)]} goes back to their Ready Area.`
  );
}

/** Spaces whose brewer may come home in a `returnBrewer` step (Overtime can't take back the Manage brewer). */
export function returnableSpaces(game: GameState): SpaceId[] {
  const step = game.step;
  if (step?.type !== 'returnBrewer') return [];
  return placedSpaces(game, step.player).filter((space) => step.job !== 'manage' || space !== 'manage');
}

/** After a Perfect serve or Overtime: one of the player's brewers in the Brewery comes home. */
export function returnBrewer(game: GameState, space: SpaceId): GameState {
  const step = game.step;
  if (step?.type !== 'returnBrewer') throw new Error('No brewer is due to come home');
  if (!returnableSpaces(game).includes(space)) {
    throw new Error(`${game.players[step.player].name} has no brewer on ${space} that can come home`);
  }
  // Back in the job, so finishJob sees where its brewer was placed (Serve and Manage spaces share the job's name).
  const resuming: GameState = { ...game, step: { type: 'job', job: step.job, space: step.job, player: step.player } };
  return finishJob(returnBrewerFrom(resuming, step.player, space));
}

/**
 * Passes the turn tracker. A player with no ready brewers must pass (bottles
 * still ferment), and the other carries on. Once neither has a ready brewer,
 * the Work phase is over.
 */
function advanceTurn(game: GameState): GameState {
  if (game.players.every((p) => p.readyBrewers === 0)) {
    return endWorkPhase(game);
  }
  const next = otherPlayer(game.currentPlayer);
  const passed: GameState = { ...game, currentPlayer: next };
  if (game.players[next].readyBrewers > 0) {
    return { ...passed, step: { type: 'place' } };
  }
  return endAction(withLog(passed, `${game.players[next].name} has no ready brewers and passes.`));
}

/**
 * The Rest phase, in the rulebook's order: the brewers come home, every
 * customer is thirsty again, a new customer arrives, a recipe is revealed,
 * and the Brewmaster moves on and works. Then the next round starts with
 * whoever the turn tracker points at (it keeps alternating across rounds),
 * unless that was the final round.
 */
function endWorkPhase(game: GameState): GameState {
  let rest = withLog(
    {
      ...game,
      players: game.players.map((p) => ({ ...p, readyBrewers: p.brewers })) as GameState['players'],
      board: { ...game.board, spaces: emptySpaces(), faceDown: [] },
    },
    'Every brewer has worked. Rest phase: the brewers come home and every customer is thirsty again.'
  );
  rest = revealRecipe(drawCustomer(rest));

  const brewmaster = BREWMASTER_NEXT[rest.board.brewmaster];
  rest = withLog(
    { ...rest, board: { ...rest.board, brewmaster } },
    `The Brewmaster moves to ${JOB_LABELS[brewmaster]}.`
  );
  if (brewmaster === 'flush') {
    const returned = rest.board.discard.length;
    if (returned > 0) rest = withLog(emptyDiscardIntoTin(rest), `${returned} discarded tokens go back in the tin.`);
  } else if (brewmaster === 'advertise') {
    rest = drawCustomer(rest);
  } else {
    rest = revealRecipe(rest);
  }

  if (rest.finalRound !== null && rest.round >= rest.finalRound) {
    return endGame(rest, `That was the final round.`);
  }
  const next = otherPlayer(game.currentPlayer);
  const round = rest.round + 1;
  return withLog(
    { ...rest, currentPlayer: next, step: { type: 'place' }, round },
    `Round ${round}${round === rest.finalRound ? ' (the final round)' : ''} begins. ${game.players[next].name} goes first.`
  );
}

/** The Brew job (or the Brewmaster's free Brew) being resolved, or throws. */
function assertBrewing(game: GameState): { player: PlayerIndex } {
  assertPhase(game, 'playing');
  const step = game.step;
  if (step?.type !== 'job' || step.job !== 'brew') throw new Error('No Brew is being taken');
  return { player: step.player };
}

/**
 * Brew: the brewing player swaps the token at `from` with its neighbour at
 * `to`. The first swap starts a chain with that token; while the chain is
 * open, only the same token (now at `game.brew.slot`) may keep swapping. The
 * chain closes by itself once the token has no legal swap left, or earlier via
 * endBrew - the player never has to take the longest chain, but must make at
 * least one swap (you can only send a brewer to Brew with a legal swap).
 *
 * There's deliberately no limit on revisiting slots: a hop can always swap, so
 * its chain only ends via endBrew, and the rulebook's tips recommend "power
 * moves" moving a hop in a circular path.
 */
export function brewSwap(game: GameState, from: CopperSlot, to: CopperSlot): GameState {
  const { player } = assertBrewing(game);
  if (game.brew && !sameSlot(game.brew.slot, from)) {
    throw new Error('Only the token already being brewed can keep swapping');
  }
  const current = game.players[player].copper;
  if (!isLegalSwap(current, from, to)) {
    throw new Error(
      `Illegal Brew swap from column ${from.column} slot ${from.slot} to column ${to.column} slot ${to.slot}`
    );
  }
  const copper = swapTokens(current, from, to);
  const swaps = (game.brew?.swaps ?? 0) + 1;
  const swapped: GameState = {
    ...game,
    players: updatePlayer(game.players, player, (p) => ({ ...p, copper })),
  };

  if (getLegalTargets(copper, to).length > 0) {
    return { ...swapped, brew: { slot: to, swaps } };
  }
  return finishBrew({ ...swapped, brew: null }, swaps);
}

/** Stops an open Brew chain early. */
export function endBrew(game: GameState): GameState {
  assertBrewing(game);
  if (!game.brew) {
    throw new Error('There is no Brew in progress to end');
  }
  return finishBrew({ ...game, brew: null }, game.brew.swaps);
}

function finishBrew(game: GameState, swaps: number): GameState {
  const { player } = assertBrewing(game);
  return finishJob(withLog(game, `${game.players[player].name} brews: ${swaps} ${swaps === 1 ? 'swap' : 'swaps'}.`));
}

/**
 * The public part of a player's recipe hand: each card's colour tier, which is
 * printed on its back. Anyone may ask to see an opponent's card backs.
 */
export function getRecipeBacks(player: PlayerState): BeerColour[] {
  return player.recipeHand.map((recipe) => recipe.colour);
}
