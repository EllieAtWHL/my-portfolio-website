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
  type BeerColour,
  type Customer,
  type MaltColour,
  type Recipe,
  type ReputationCard,
  type TokenType,
} from './data';
import { deal, shuffle } from './deck';
import { getLegalTargets, isLegalSwap, sameSlot, swapTokens, type Copper, type CopperSlot } from './copper';
import { emptySpaces, jobOf, JOB_LABELS, type JobId, type SpaceId, type SpaceOccupancy } from './brewery';

export type { Copper, CopperSlot, CopperToken } from './copper';

/**
 * - `returnRecipe`: the second player has drawn an extra recipe and must choose
 *   one to shuffle back into the deck.
 * - `hopSwap`: `currentPlayer` must swap their setup hop into their Copper
 *   (first player, then second).
 * - `playing`: rounds of a Work phase then a Rest phase. `step` says what the
 *   game is waiting for.
 * - `finished`: the game is over (WEB-184).
 */
export type GamePhase = 'returnRecipe' | 'hopSwap' | 'playing' | 'finished';

export type PlayerIndex = 0 | 1;

/** Spaces on the Brewmaster's path (Manage -> Flush -> Advertise -> Manage, WEB-184). */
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
  /** Secret reputation cards, scored at game end (WEB-184). */
  reputation: ReputationCard[];
}

export interface BoardState {
  /**
   * The shared token pool. It's a bag: order is meaningless after setup, so
   * later draws (Mash, WEB-183) must draw at random rather than from the front.
   */
  tin: TokenType[];
  customerDeck: Customer[];
  thirstyCustomers: Customer[];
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
}

/**
 * - `place`: `currentPlayer` must send a ready brewer to a job space.
 * - `job`: `player` is resolving `job`. `space` is null for the Brewmaster's
 *   free out-of-turn Brew, which uses no brewer.
 * - `brewmasterOffer`: `player`'s opponent just sent a brewer to the
 *   Brewmaster's space, so `player` may take a free Brew, or decline.
 */
export type Step =
  | { type: 'place' }
  | { type: 'job'; job: JobId; space: SpaceId | null; player: PlayerIndex }
  | { type: 'brewmasterOffer'; player: PlayerIndex };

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

/** Why `player` can't do `job` right now, or null if they can. */
function jobBlock(game: GameState, player: PlayerIndex, job: JobId): string | null {
  if (job === 'brew' && !canBrew(game.players[player].copper)) {
    return 'No token in your Copper has a legal swap';
  }
  return null;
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
      // The Brew puzzle: brewSwap / endBrew finish the job.
      return started;
    default:
      // Job effects arrive in WEB-182 (Bottle, Serve) and WEB-183 (the rest).
      return finishJob(started);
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

/**
 * Bottles ferment after every action or pass. A no-op until fermentation
 * arrives in WEB-182.
 */
function ferment(game: GameState): GameState {
  return game;
}

/** An action (or pass) is over: bottles ferment, then the turn passes. */
function endAction(game: GameState): GameState {
  return advanceTurn(ferment(game));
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
 * The Rest phase: every brewer comes home and a new round starts with whoever
 * the turn tracker points at (it keeps alternating across rounds). The rest
 * of the Rest phase arrives in WEB-184.
 */
function endWorkPhase(game: GameState): GameState {
  const next = otherPlayer(game.currentPlayer);
  const round = game.round + 1;
  return withLog(
    {
      ...game,
      players: game.players.map((p) => ({ ...p, readyBrewers: p.brewers })) as GameState['players'],
      board: { ...game.board, spaces: emptySpaces() },
      currentPlayer: next,
      step: { type: 'place' },
      round,
    },
    'Every brewer has worked. Rest phase: the brewers come home.',
    `Round ${round} begins. ${game.players[next].name} goes first.`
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
