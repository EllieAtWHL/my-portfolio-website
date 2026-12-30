import {
  answerBrewmasterOffer,
  advertise,
  bottle,
  brewSwap,
  chooseResearch,
  flush,
  manage,
  manageBlock,
  chooseFermentToken,
  createNewGame,
  endBrew,
  getPlacementBlock,
  getRecipeBacks,
  placeBrewer,
  returnBrewer,
  returnRecipe,
  returnableSpaces,
  revealReputation,
  serve,
  servableCustomers,
  bottleableColumns,
  swapSetupHop,
  type Beer,
  type Copper,
  type GameState,
} from '../game';
import { CUSTOMERS, RECIPES, REPUTATION_CARDS, TOKEN_COUNTS, type TokenType } from '../data';
import { getLegalTargets } from '../copper';
import { isFullyFermented, suggestArrangement } from '../beer';
import { JOB_SPACES, type SpaceId } from '../brewery';
import { soleLeader } from '../scoring';

// ---------------------------------------------------------------------------
// Deterministic shuffle fixture
//
// shuffle() is Fisher-Yates driven by Math.random(). With Math.random() pinned
// to 0, every swap targets index 0, which (worked through by hand, and the
// same as useRegicideGame.test.ts) always rotates the array left by one:
// element 0 moves to the end and everything else shifts down one index.
//
// createNewGame() consumes randomness in this order: first player, tin,
// customers, recipes, reputation. With Math.random() = 0:
//
//   first player: Math.random() < 0.5 -> player one (index 0) goes first,
//     so player two is second and gets the extra recipe draw
//   tin (built yellow x16, orange x16, brown x16), rotated:
//     yellow x15, orange x16, brown x16, yellow
//   player one's Copper = the first 16 draws, column by column, bottom-up:
//     [y,y,y,y] [y,y,y,y] [y,y,y,y] [y,y,y,o]
//   player two's Copper = the next 16:
//     [o,o,o,o] [o,o,o,o] [o,o,o,o] [o,o,o,b]
//   tin left: brown x15, yellow
//   customers (CUSTOMERS order), rotated: india, munich, tokyo, czech, english,
//     russian, belgian, american, scottish, oktoberfest, irish, jamaican
//     loyal: P1 india-pale-ale, P2 munich-dark-lager; thirsty: tokyo, czech
//   recipes, rotated: recipe-02..16, recipe-01
//     hands: P1 [02], P2 [03]; revealed 04, 05, 06; P2's extra draw: 07
//     deck left: 08..16, 01
//   reputation, rotated: reputation-2..7, reputation-1
//     public: 2; P1: 3, 4; P2: 5, 6; set aside: 7, 1
//
// returnRecipe('recipe-07') then reshuffles [08..16, 01, 07] -> [09..16, 01, 07, 08].
// ---------------------------------------------------------------------------

const y: TokenType = 'yellow';
const o: TokenType = 'orange';
const b: TokenType = 'brown';

const ids = (cards: readonly { id: string }[]) => cards.map((card) => card.id);
const count = (tokens: readonly (TokenType | null)[], type: TokenType) => tokens.filter((t) => t === type).length;
const recipeIds = (...numbers: number[]) => numbers.map((n) => `recipe-${String(n).padStart(2, '0')}`);

function dealFixtureGame(): GameState {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  return createNewGame('Alice', 'Bob');
}

/** Plays both setup choices: P2 returns recipe-07, then P1 and P2 each swap a middle malt. */
function completeFixtureSetup(): GameState {
  let game = dealFixtureGame();
  game = returnRecipe(game, 'recipe-07');
  game = swapSetupHop(game, { column: 1, slot: 1 });
  return swapSetupHop(game, { column: 2, slot: 1 });
}

describe('createNewGame', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fills each Copper column by column from the left, bottom-up, player one first', () => {
    const game = dealFixtureGame();

    expect(game.players[0].copper).toEqual([
      [y, y, y, y],
      [y, y, y, y],
      [y, y, y, y],
      [y, y, y, o],
    ]);
    expect(game.players[1].copper).toEqual([
      [o, o, o, o],
      [o, o, o, o],
      [o, o, o, o],
      [o, o, o, b],
    ]);
    expect(game.board.tin).toEqual([...Array(15).fill(b), y]);
  });

  it('starts both players on $0 with 2 ready brewers, and stocks the supply', () => {
    const game = dealFixtureGame();

    for (const player of game.players) {
      expect(player.cash).toBe(0);
      expect(player.readyBrewers).toBe(2);
    }
    expect(game.players.map((p) => p.name)).toEqual(['Alice', 'Bob']);
    expect(game.board.supply).toEqual({ upgradeTokens: 2, spareBrewers: [1, 1] });
  });

  it('starts the Brewmaster on Manage', () => {
    expect(dealFixtureGame().board.brewmaster).toBe('manage');
  });

  it('deals 1 loyal customer each and 2 thirsty customers, with no overlap', () => {
    const game = dealFixtureGame();

    expect(ids(game.players[0].loyalCustomers)).toEqual(['india-pale-ale']);
    expect(ids(game.players[1].loyalCustomers)).toEqual(['munich-dark-lager']);
    expect(ids(game.board.thirstyCustomers)).toEqual(['tokyo-extra-dry-lager', 'czech-pilsner']);
    expect(game.board.customerDeck).toHaveLength(8);

    const allCustomers = [
      ...game.players.flatMap((p) => ids(p.loyalCustomers)),
      ...ids(game.board.thirstyCustomers),
      ...ids(game.board.customerDeck),
    ];
    expect(new Set(allCustomers).size).toBe(CUSTOMERS.length);
  });

  it('deals 1 recipe each, reveals 3, and gives the second player an extra draw', () => {
    const game = dealFixtureGame();

    expect(ids(game.players[0].recipeHand)).toEqual(recipeIds(2));
    expect(ids(game.players[1].recipeHand)).toEqual(recipeIds(3, 7));
    expect(ids(game.board.revealedRecipes)).toEqual(recipeIds(4, 5, 6));
    expect(ids(game.board.recipeDeck)).toEqual(recipeIds(8, 9, 10, 11, 12, 13, 14, 15, 16, 1));
  });

  it('deals 1 public and 2 secret reputation cards each, and keeps the other 2 out of state', () => {
    const game = dealFixtureGame();

    expect(game.board.publicReputation.id).toBe('reputation-2');
    expect(ids(game.players[0].reputation)).toEqual(['reputation-3', 'reputation-4']);
    expect(ids(game.players[1].reputation)).toEqual(['reputation-5', 'reputation-6']);

    const serialised = JSON.stringify(game);
    expect(serialised).not.toContain('reputation-7');
    expect(serialised).not.toContain('reputation-1"');
    expect(REPUTATION_CARDS).toHaveLength(7);
  });

  it('waits on the second player to return a recipe', () => {
    const game = dealFixtureGame();

    expect(game.firstPlayer).toBe(0);
    expect(game.phase).toBe('returnRecipe');
    expect(game.currentPlayer).toBe(1);
  });

  it('gives player two the first turn when the random pick goes their way', () => {
    jest.spyOn(Math, 'random').mockReturnValueOnce(0.5).mockReturnValue(0);
    const game = createNewGame('Alice', 'Bob');

    expect(game.firstPlayer).toBe(1);
    // Player one now goes second, so they get the extra recipe and return one.
    expect(game.currentPlayer).toBe(0);
    expect(game.players[0].recipeHand).toHaveLength(2);
    expect(game.players[1].recipeHand).toHaveLength(1);
  });

  it('never loses or duplicates a card or token', () => {
    const game = dealFixtureGame();
    const tokens = [...game.players.flatMap((p) => p.copper.flat()), ...game.board.tin];
    const recipes = [
      ...game.players.flatMap((p) => ids(p.recipeHand)),
      ...ids(game.board.revealedRecipes),
      ...ids(game.board.recipeDeck),
    ];

    expect(tokens).toHaveLength(48);
    expect([y, o, b].map((malt) => count(tokens, malt))).toEqual([16, 16, 16]);
    expect(new Set(recipes).size).toBe(RECIPES.length);
    expect(recipes).toHaveLength(RECIPES.length);
  });
});

describe('returnRecipe', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shuffles the chosen card back into the deck, leaving a hand of 1', () => {
    const game = returnRecipe(dealFixtureGame(), 'recipe-07');

    expect(ids(game.players[1].recipeHand)).toEqual(recipeIds(3));
    expect(ids(game.board.recipeDeck)).toEqual(recipeIds(9, 10, 11, 12, 13, 14, 15, 16, 1, 7, 8));
    expect(ids(game.board.revealedRecipes)).toEqual(recipeIds(4, 5, 6));
  });

  it('lets the player return the card they were dealt instead of the extra one', () => {
    const game = returnRecipe(dealFixtureGame(), 'recipe-03');
    expect(ids(game.players[1].recipeHand)).toEqual(recipeIds(7));
  });

  it('moves on to the first player’s hop swap', () => {
    const game = returnRecipe(dealFixtureGame(), 'recipe-07');

    expect(game.phase).toBe('hopSwap');
    expect(game.currentPlayer).toBe(0);
  });

  it('rejects a recipe that is not in the hand', () => {
    expect(() => returnRecipe(dealFixtureGame(), 'recipe-04')).toThrow(/not in Bob's hand/);
  });

  it('rejects being called outside the returnRecipe phase', () => {
    const game = returnRecipe(dealFixtureGame(), 'recipe-07');
    expect(() => returnRecipe(game, 'recipe-03')).toThrow(/Expected phase 'returnRecipe'/);
  });
});

describe('swapSetupHop', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("replaces the chosen malt in the current player's Copper and returns it to the tin", () => {
    const game = swapSetupHop(returnRecipe(dealFixtureGame(), 'recipe-07'), { column: 3, slot: 3 });

    expect(game.players[0].copper[3]).toEqual([y, y, y, 'hops']);
    expect(game.players[1].copper[3]).toEqual([o, o, o, b]);
    expect(game.board.tin).toEqual([...Array(15).fill(b), y, o]);
    expect(game.phase).toBe('hopSwap');
    expect(game.currentPlayer).toBe(1);
  });

  it('starts play once both players have swapped, with the remaining 4 hops in the tin', () => {
    const game = completeFixtureSetup();

    expect(game.players[0].copper[1]).toEqual([y, 'hops', y, y]);
    expect(game.players[1].copper[2]).toEqual([o, 'hops', o, o]);
    expect(game.phase).toBe('playing');
    expect(game.currentPlayer).toBe(0);
    // 16 undealt malts + the 2 displaced malts + the 4 remaining hops.
    expect(game.board.tin).toHaveLength(22);
    expect([y, o, b, 'hops'].map((t) => count(game.board.tin, t as TokenType))).toEqual([2, 1, 15, 4]);
  });

  it('runs the swaps in turn order when player two goes first', () => {
    jest.spyOn(Math, 'random').mockReturnValueOnce(0.5).mockReturnValue(0);
    let game = createNewGame('Alice', 'Bob');
    game = returnRecipe(game, game.players[0].recipeHand[0].id);

    expect(game.currentPlayer).toBe(1);
    game = swapSetupHop(game, { column: 0, slot: 0 });
    expect(game.currentPlayer).toBe(0);
    game = swapSetupHop(game, { column: 0, slot: 0 });
    expect(game.phase).toBe('playing');
    expect(game.currentPlayer).toBe(1);
  });

  it('rejects a slot outside the Copper', () => {
    const game = returnRecipe(dealFixtureGame(), 'recipe-07');
    expect(() => swapSetupHop(game, { column: 4, slot: 0 })).toThrow(/No Copper slot/);
    expect(() => swapSetupHop(game, { column: 0, slot: 4 })).toThrow(/No Copper slot/);
  });

  it('rejects swapping onto a hop', () => {
    const game = { ...returnRecipe(dealFixtureGame(), 'recipe-07') };
    game.players = [
      { ...game.players[0], copper: [['hops', y, y, y], ...game.players[0].copper.slice(1)] },
      game.players[1],
    ];
    expect(() => swapSetupHop(game, { column: 0, slot: 0 })).toThrow(/must replace a malt/);
  });

  it('rejects being called before the recipe has been returned', () => {
    expect(() => swapSetupHop(dealFixtureGame(), { column: 0, slot: 0 })).toThrow(/Expected phase 'hopSwap'/);
  });
});

describe('getRecipeBacks', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("exposes only the colour tier of each card in a player's hand", () => {
    const game = dealFixtureGame();

    // recipe-03 is dark, recipe-07 is light (see RECIPES).
    expect(getRecipeBacks(game.players[1])).toEqual(['dark', 'light']);
    expect(getRecipeBacks(game.players[0])).toEqual(['medium']);
  });
});

describe('Brew', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // The legality rules themselves are covered in copper.test.ts; these check
  // how a Brew chain is tracked in game state.
  const slot = (column: number, s: number) => ({ column, slot: s });

  /** The fixture game after setup, with player one's brewer sent to Brew. */
  const brewing = (): GameState => placeBrewer(completeFixtureSetup(), 'brew-1');

  /** As brewing(), with player one (the current player) given `copper`. */
  function playingWith(copper: Copper): GameState {
    const game = completeFixtureSetup();
    return placeBrewer({ ...game, players: [{ ...game.players[0], copper }, game.players[1]] }, 'brew-1');
  }

  it('starts with no Brew in progress', () => {
    expect(dealFixtureGame().brew).toBeNull();
    expect(completeFixtureSetup().brew).toBeNull();
  });

  it("swaps in the current player's Copper and keeps the chain open while the token can move", () => {
    // Fixture after setup: player one's hop is at column 1 (index), slot 1.
    const game = brewSwap(brewing(), slot(1, 1), slot(0, 0));

    expect(game.players[0].copper[0]).toEqual(['hops', y, y, y]);
    expect(game.players[0].copper[1]).toEqual([y, y, y, y]);
    expect(game.players[1].copper).toEqual(completeFixtureSetup().players[1].copper);
    expect(game.brew).toEqual({ slot: slot(0, 0), swaps: 1 });
  });

  it('lets the same token keep swapping, counting the swaps', () => {
    let game = brewSwap(brewing(), slot(1, 1), slot(0, 0));
    game = brewSwap(game, slot(0, 0), slot(1, 0));

    expect(game.players[0].copper[1]).toEqual(['hops', y, y, y]);
    expect(game.brew).toEqual({ slot: slot(1, 0), swaps: 2 });
  });

  it('lets a hop keep going round in a circle (the rulebook\'s hop "power move")', () => {
    // Hop at (1,1) -> (0,1) -> (1,2) -> (2,1) -> (1,1): back where it started.
    let game = brewing();
    for (const [from, to] of [
      [slot(1, 1), slot(0, 1)],
      [slot(0, 1), slot(1, 2)],
      [slot(1, 2), slot(2, 1)],
      [slot(2, 1), slot(1, 1)],
    ]) {
      game = brewSwap(game, from, to);
    }

    expect(game.brew).toEqual({ slot: slot(1, 1), swaps: 4 });
    expect(game.players[0].copper[1][1]).toBe('hops');
  });

  it('only lets the token already being brewed keep swapping', () => {
    const game = brewSwap(brewing(), slot(1, 1), slot(0, 0));
    // (3,3) orange -> (2,2) yellow would be legal on its own.
    expect(() => brewSwap(game, slot(3, 3), slot(2, 2))).toThrow(/Only the token already being brewed/);
  });

  it('lets the player stop the chain early, which ends their action', () => {
    const game = endBrew(brewSwap(brewing(), slot(1, 1), slot(0, 0)));

    expect(game.brew).toBeNull();
    expect(game.players[0].copper[0]).toEqual(['hops', y, y, y]);
    expect(game.step).toEqual({ type: 'place' });
    expect(game.currentPlayer).toBe(1);
    expect(game.log.at(-1)).toBe('Alice brews: 1 swap.');
  });

  it('closes the chain by itself once the token has no legal swap left', () => {
    // The orange at (1,1) can drop down-left past the yellow at (0,0), and from
    // there it's stuck: the orange below-right is the same shade and the yellow
    // above-right is lighter.
    const copper: Copper = [
      [y, b, b, b],
      [o, o, b, b],
      [b, b, b, b],
      [b, b, b, b],
    ];
    const game = brewSwap(playingWith(copper), slot(1, 1), slot(0, 0));

    expect(game.players[0].copper[0][0]).toBe(o);
    expect(game.players[0].copper[1][1]).toBe(y);
    expect(game.brew).toBeNull();
    expect(game.currentPlayer).toBe(1);
  });

  it('rejects an illegal swap and leaves the game unchanged', () => {
    const game = brewing();
    // Yellow down past yellow: same shade. ((1,1) holds the hop, so (0,0)->(1,1) would be legal.)
    expect(() => brewSwap(game, slot(0, 0), slot(1, 0))).toThrow(/Illegal Brew swap/);
    // Same column.
    expect(() => brewSwap(game, slot(1, 1), slot(1, 2))).toThrow(/Illegal Brew swap/);
    expect(game.players[0].copper[1]).toEqual([y, 'hops', y, y]);
  });

  it('only brews once play has started, with a brewer on Brew', () => {
    const setup = returnRecipe(dealFixtureGame(), 'recipe-07');
    expect(() => brewSwap(setup, slot(0, 0), slot(1, 0))).toThrow(/Expected phase 'playing'/);
    expect(() => endBrew(setup)).toThrow(/Expected phase 'playing'/);
    expect(() => brewSwap(completeFixtureSetup(), slot(1, 1), slot(0, 0))).toThrow(/No Brew is being taken/);
  });

  it('refuses to end a Brew before the first swap', () => {
    expect(() => endBrew(brewing())).toThrow(/no Brew in progress/);
  });
});

describe('the Work phase', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** Sends the current player's brewer to a Brew space and makes their first legal swap, ending the Brew. */
  function brewOnce(game: GameState, space: 'brew-1' | 'brew-2'): GameState {
    let next = placeBrewer(game, space);
    const player = next.step?.type === 'job' ? next.step.player : next.currentPlayer;
    const copper = next.players[player].copper;
    for (let column = 0; column < copper.length; column++) {
      for (let s = 0; s < copper[column].length; s++) {
        for (const to of [
          { column: column - 1, slot: s },
          { column: column + 1, slot: s },
          { column: column - 1, slot: s + 1 },
          { column: column + 1, slot: s + 1 },
          { column: column - 1, slot: s - 1 },
          { column: column + 1, slot: s - 1 },
        ]) {
          try {
            next = brewSwap(next, { column, slot: s }, to);
            return next.brew ? endBrew(next) : next;
          } catch {
            // Not a legal swap: try the next one.
          }
        }
      }
    }
    throw new Error('No legal Brew swap in the fixture');
  }

  it('starts round 1 waiting on the first player to place a brewer', () => {
    const game = completeFixtureSetup();

    expect(game.round).toBe(1);
    expect(game.step).toEqual({ type: 'place' });
    expect(game.currentPlayer).toBe(0);
    expect(Object.values(game.board.spaces).every((occupant) => occupant === null)).toBe(true);
    expect(game.log).toEqual(['Round 1 begins. Alice goes first.']);
  });

  it('uses up a ready brewer, marks the space as theirs and passes the turn after each single placement', () => {
    let game = placeBrewer(completeFixtureSetup(), 'mash');

    expect(game.players[0].readyBrewers).toBe(1);
    expect(game.board.spaces.mash).toBe(0);
    expect(game.currentPlayer).toBe(1);

    // Interleave: Bob, then Alice again, within the same Work phase.
    game = placeBrewer(game, 'break');
    expect(game.board.spaces.break).toBe(1);
    expect(game.players[1].readyBrewers).toBe(1);
    expect(game.currentPlayer).toBe(0);
    expect(game.round).toBe(1);

    game = brewOnce(game, 'brew-1');
    expect(game.board.spaces['brew-1']).toBe(0);
    expect(game.players[0].readyBrewers).toBe(0);
    expect(game.currentPlayer).toBe(1);
  });

  it("displaces an opponent's brewer back to their Ready Area, where they can use it again", () => {
    let game = placeBrewer(completeFixtureSetup(), 'mash');
    game = placeBrewer(game, 'mash');

    expect(game.board.spaces.mash).toBe(1);
    expect(game.players[0].readyBrewers).toBe(2);
    expect(game.players[1].readyBrewers).toBe(1);
    expect(game.log).toContain("Bob sends a brewer to Mash, sending Alice's brewer back to their Ready Area.");
  });

  it('never lets a player replace their own brewer', () => {
    let game = placeBrewer(completeFixtureSetup(), 'mash');
    game = placeBrewer(game, 'break');

    expect(getPlacementBlock(game, 'mash')).toBe('You already have a brewer here');
    expect(() => placeBrewer(game, 'mash')).toThrow(/already have a brewer here/);
  });

  it('lets a player use the second Brew space while their brewer is on the first', () => {
    let game = brewOnce(completeFixtureSetup(), 'brew-1');
    game = placeBrewer(game, 'break');

    expect(getPlacementBlock(game, 'brew-2')).toBeNull();
    expect(brewOnce(game, 'brew-2').board.spaces).toMatchObject({ 'brew-1': 0, 'brew-2': 0 });
  });

  it('only allows placement on your own turn, with a ready brewer', () => {
    const setup = returnRecipe(dealFixtureGame(), 'recipe-07');
    expect(getPlacementBlock(setup, 'mash')).toBe('Not the time to place a brewer');
    expect(() => placeBrewer(setup, 'mash')).toThrow(/Not the time/);

    const brewing = placeBrewer(completeFixtureSetup(), 'brew-1');
    expect(getPlacementBlock(brewing, 'mash')).toBe('Not the time to place a brewer');
  });

  it('blocks Brew when no token in the Copper can swap', () => {
    const game = completeFixtureSetup();
    const stuck: Copper = [
      [b, b, b, b],
      [b, b, b, b],
      [b, b, b, b],
      [b, b, b, b],
    ];
    const blocked = { ...game, players: [{ ...game.players[0], copper: stuck }, game.players[1]] } as GameState;
    expect(getPlacementBlock(blocked, 'brew-1')).toBe('No token in your Copper has a legal swap');
  });

  it('makes a player with no ready brewers pass while the other carries on, then ends the Work phase', () => {
    let game = completeFixtureSetup();
    // Give Bob a third brewer so Alice runs out first.
    game = { ...game, players: [game.players[0], { ...game.players[1], brewers: 3, readyBrewers: 3 }] };

    game = placeBrewer(game, 'mash'); // Alice: 1 left
    game = placeBrewer(game, 'break'); // Bob: 2 left
    game = brewOnce(game, 'brew-1'); // Alice: 0 left
    game = brewOnce(game, 'brew-2'); // Bob: 1 left, then Alice must pass

    expect(game.log.at(-1)).toBe('Alice has no ready brewers and passes.');
    expect(game.currentPlayer).toBe(1);
    expect(game.step).toEqual({ type: 'place' });
    expect(game.round).toBe(1);

    game = flush(placeBrewer(game, 'flush'), []); // Bob: 0 left -> both out
    expect(game.round).toBe(2);
    expect(game.players.map((p) => p.readyBrewers)).toEqual([2, 3]);
    expect(Object.values(game.board.spaces).every((occupant) => occupant === null)).toBe(true);
    // The turn tracker keeps alternating: Bob acted last, so Alice starts round 2.
    expect(game.currentPlayer).toBe(0);
    expect(game.step).toEqual({ type: 'place' });
    expect(game.log).toContain(
      'Every brewer has worked. Rest phase: the brewers come home and every customer is thirsty again.'
    );
    expect(game.log.at(-1)).toBe('Round 2 begins. Alice goes first.');
  });

  describe("the Brewmaster's space", () => {
    // Moves the Brewmaster to Flush and sends the current player's brewer there, keeping their hops.
    const sendToBrewmaster = (game: GameState): GameState =>
      flush(placeBrewer({ ...game, board: { ...game.board, brewmaster: 'flush' } }, 'flush'), []);

    it('offers the opponent a free out-of-turn Brew', () => {
      const game = sendToBrewmaster(completeFixtureSetup());

      expect(game.step).toEqual({ type: 'brewmasterOffer', player: 1 });
      expect(game.board.spaces.flush).toBe(0);
    });

    it('lets the opponent decline, and the turn passes as usual', () => {
      const game = answerBrewmasterOffer(sendToBrewmaster(completeFixtureSetup()), false);

      expect(game.step).toEqual({ type: 'place' });
      expect(game.currentPlayer).toBe(1);
      expect(game.players[1].copper).toEqual(completeFixtureSetup().players[1].copper);
      expect(game.log.at(-1)).toBe("Bob declines the Brewmaster's free Brew.");
    });

    it('lets the opponent accept a Brew that uses no brewer, then the turn passes to them', () => {
      let game = answerBrewmasterOffer(sendToBrewmaster(completeFixtureSetup()), true);
      expect(game.step).toEqual({ type: 'job', job: 'brew', space: null, player: 1 });

      // Bob's hop is at (2,1): swap it up-left.
      game = endBrew(brewSwap(game, { column: 2, slot: 1 }, { column: 1, slot: 2 }));
      expect(game.players[1].copper[1][2]).toBe('hops');
      expect(game.players[1].readyBrewers).toBe(2);
      expect(game.board.spaces['brew-1']).toBeNull();
      expect(game.currentPlayer).toBe(1);
      expect(game.step).toEqual({ type: 'place' });
    });

    it('is not offered when the opponent has no legal swap', () => {
      const game = completeFixtureSetup();
      const stuck: Copper = Array.from({ length: 4 }, () => [b, b, b, b]);
      const placed = sendToBrewmaster({ ...game, players: [game.players[0], { ...game.players[1], copper: stuck }] });
      expect(placed.step).toEqual({ type: 'place' });
      expect(placed.currentPlayer).toBe(1);
    });

    it('rejects an answer when nothing was offered', () => {
      expect(() => answerBrewmasterOffer(completeFixtureSetup(), true)).toThrow(/no Brewmaster offer/);
    });
  });
});

describe('Bottle, fermentation and Serve', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // After setup, Alice's Copper is [y,y,y,y] [y,H,y,y] [y,y,y,y] [y,y,y,o] and
  // she holds recipe-02 (y,o,o,o). Bob's is [o,o,o,o] [o,o,o,o] [o,H,o,o]
  // [o,o,o,b] and he holds recipe-03 (y,b,b,b). Revealed: 04 (y,y,b,b), 05, 06.
  // Thirsty: Tokyo (oooo) and Czech (yybb). Loyal: Alice India (yyyo), Bob Munich (yooo).
  const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;
  const fermented = (id: string, contaminant: TokenType | null = null): Beer => ({
    recipe: recipe(id),
    bottle: [null, null, null, null],
    contaminant,
  });

  /** The fixture game after setup, with Alice holding `beers`. */
  function withAliceBeers(...beers: Beer[]): GameState {
    const game = completeFixtureSetup();
    return { ...game, players: [{ ...game.players[0], beers }, game.players[1]] };
  }

  describe('Bottle', () => {
    it('needs a recipe and a full Copper column', () => {
      const game = completeFixtureSetup();
      expect(getPlacementBlock(game, 'bottle')).toBeNull();

      const emptyCopper = game.players[0].copper.map((column) => column.map(() => null));
      const noColumn = {
        ...game,
        players: [{ ...game.players[0], copper: emptyCopper }, game.players[1]],
      } as GameState;
      expect(getPlacementBlock(noColumn, 'bottle')).toBe('No full Copper column to bottle');
    });

    it("pours a whole column onto a recipe from the hand, in the player's order, leaving the column empty", () => {
      let game = placeBrewer(completeFixtureSetup(), 'bottle');
      expect(game.step).toEqual({ type: 'job', job: 'bottle', space: 'bottle', player: 0 });

      // Column 4 (index 3) is y,y,y,o bottom-up: put the orange on space 2.
      game = bottle(game, 'recipe-02', 3, [0, 3, 1, 2]);
      const alice = game.players[0];
      expect(alice.copper[3]).toEqual([null, null, null, null]);
      expect(alice.recipeHand).toEqual([]);
      expect(alice.beers).toEqual([{ recipe: recipe('recipe-02'), bottle: [y, o, y, y], contaminant: null }]);
      expect(game.log).toContain('Alice bottles a medium YOOO.');
    });

    it('takes a revealed recipe off the table', () => {
      let game = placeBrewer(completeFixtureSetup(), 'bottle');
      game = bottle(game, 'recipe-04', 0, [0, 1, 2, 3]);

      expect(ids(game.board.revealedRecipes)).toEqual(recipeIds(5, 6));
      expect(ids(game.players[0].recipeHand)).toEqual(recipeIds(2));
      expect(game.players[0].beers.map((b) => b.recipe.id)).toEqual(['recipe-04']);
    });

    it('rejects a recipe the player can’t use, a partial column or a bad arrangement', () => {
      const game = placeBrewer(completeFixtureSetup(), 'bottle');
      expect(() => bottle(game, 'recipe-03', 0, [0, 1, 2, 3])).toThrow(/neither in Alice's hand nor revealed/);
      expect(() => bottle(game, 'recipe-02', 4, [0, 1, 2, 3])).toThrow(/isn't a full Copper column/);
      expect(() => bottle(game, 'recipe-02', 0, [0, 0, 1, 2])).toThrow(/arrangement/);
      expect(() => bottle(game, 'recipe-02', 0, [0, 1, 2])).toThrow(/arrangement/);
    });
  });

  describe('fermentation', () => {
    it('ferments a beer straight after it is bottled, with its owner picking the token', () => {
      let game = placeBrewer(completeFixtureSetup(), 'bottle');
      game = bottle(game, 'recipe-02', 3, [0, 3, 1, 2]);

      expect(game.step).toEqual({ type: 'ferment', queue: [{ player: 0, recipeId: 'recipe-02' }] });
      expect(game.currentPlayer).toBe(0);

      // Space 1 is marked orange and holds the orange: a clean discard.
      game = chooseFermentToken(game, 1);
      expect(game.players[0].beers[0]).toEqual({
        recipe: recipe('recipe-02'),
        bottle: [y, null, y, y],
        contaminant: null,
      });
      expect(game.board.discard).toEqual([o]);
      expect(game.board.tin).toHaveLength(22);
      expect(game.step).toEqual({ type: 'place' });
      expect(game.currentPlayer).toBe(1);
    });

    it("ferments both players' beers after every action within one Work phase, the turn player's first", () => {
      let game = placeBrewer(completeFixtureSetup(), 'bottle');
      game = chooseFermentToken(bottle(game, 'recipe-02', 3, [0, 3, 1, 2]), 1);

      // Bob takes Bottle from Alice: her brewer goes home and his beer is bottled.
      game = bottle(placeBrewer(game, 'bottle'), 'recipe-03', 0, [0, 1, 2, 3]);
      expect(game.step).toEqual({
        type: 'ferment',
        queue: [
          { player: 1, recipeId: 'recipe-03' },
          { player: 0, recipeId: 'recipe-02' },
        ],
      });
      // Bob's o,o,o,o on y,b,b,b: the orange on the yellow space contaminates.
      game = chooseFermentToken(game, 0);
      expect(game.players[1].beers[0].contaminant).toBe(o);
      // Alice's yellow on the orange-marked space 2 contaminates too.
      game = chooseFermentToken(game, 2);
      expect(game.players[0].beers[0]).toEqual({
        recipe: recipe('recipe-02'),
        bottle: [y, null, null, y],
        contaminant: y,
      });
      expect(game.step).toEqual({ type: 'place' });
      expect(game.currentPlayer).toBe(0);
    });

    it('ferments a beer with one token left by itself, and flags it ready to serve', () => {
      const game = withAliceBeers({ recipe: recipe('recipe-02'), bottle: [null, null, o, null], contaminant: null });
      const after = placeBrewer(game, 'mash');

      expect(after.players[0].beers[0].bottle).toEqual([null, null, null, null]);
      expect(after.board.discard).toEqual([o]);
      expect(after.log).toContain("Alice's medium YOOO ferments: a medium malt is discarded. It is ready to serve.");
      expect(after.step).toEqual({ type: 'place' });
    });

    it('also ferments after a pass', () => {
      let game = completeFixtureSetup();
      game = {
        ...game,
        players: [
          {
            ...game.players[0],
            readyBrewers: 0,
            beers: [{ recipe: recipe('recipe-02'), bottle: [y, null, null, o], contaminant: null }],
          },
          game.players[1],
        ],
        currentPlayer: 1,
      };
      // Bob places; Alice's beer ferments (her pick), then Alice passes and it ferments again.
      game = placeBrewer(game, 'mash');
      expect(game.step).toEqual({ type: 'ferment', queue: [{ player: 0, recipeId: 'recipe-02' }] });
      game = chooseFermentToken(game, 0);
      expect(game.log).toContain('Alice has no ready brewers and passes.');
      expect(game.players[0].beers[0].bottle).toEqual([null, null, null, null]);
      expect(game.currentPlayer).toBe(1);
    });

    it('rejects a pick when nothing is fermenting', () => {
      expect(() => chooseFermentToken(completeFixtureSetup(), 0)).toThrow(/Nothing is fermenting/);
    });
  });

  describe('Serve', () => {
    it('needs a fully fermented beer, contaminated or not', () => {
      expect(getPlacementBlock(completeFixtureSetup(), 'serve')).toBe('No fully fermented beer');
      const fermenting = withAliceBeers({
        recipe: recipe('recipe-02'),
        bottle: [y, null, null, null],
        contaminant: null,
      });
      expect(getPlacementBlock(fermenting, 'serve')).toBe('No fully fermented beer');
      expect(getPlacementBlock(withAliceBeers(fermented('recipe-02', 'hops')), 'serve')).toBeNull();
    });

    it('below Perfect: pays the printed amount, flips the customer face-down and returns the recipe to the hand', () => {
      // recipe-02 (yooo) for Tokyo (oooo): one different, Smooth, $3.
      let game = placeBrewer(withAliceBeers(fermented('recipe-02')), 'serve');
      game = serve(game, 'recipe-02', 'tokyo-extra-dry-lager');

      const alice = game.players[0];
      expect(alice.cash).toBe(3);
      expect(alice.beers).toEqual([]);
      expect(ids(alice.recipeHand)).toEqual(recipeIds(2, 2));
      expect(game.board.faceDown).toEqual(['tokyo-extra-dry-lager']);
      // The customer stays in the row (face-down), and no new customer is drawn.
      expect(ids(game.board.thirstyCustomers)).toEqual(['tokyo-extra-dry-lager', 'czech-pilsner']);
      expect(game.board.customerDeck).toHaveLength(8);
      expect(game.log).toContain('Alice serves the medium YOOO to Tokyo Extra Dry Lager: Smooth. They pay $3.');
      expect(game.currentPlayer).toBe(1);
    });

    it('lowers the rating for a contaminated beer', () => {
      let game = placeBrewer(withAliceBeers(fermented('recipe-10', 'hops')), 'serve');
      game = serve(game, 'recipe-10', 'tokyo-extra-dry-lager');
      // Perfect -> Smooth: $5.
      expect(game.players[0].cash).toBe(5);
      expect(game.board.faceDown).toEqual(['tokyo-extra-dry-lager']);
      // The contaminant leaves with the beer: to the discard pile, not out of the game.
      expect(game.board.discard).toEqual(['hops']);
    });

    it('Perfect: wins the customer and, with only the Serve brewer out, brings it straight home', () => {
      let game = placeBrewer(withAliceBeers(fermented('recipe-10')), 'serve');
      game = serve(game, 'recipe-10', 'tokyo-extra-dry-lager');

      const alice = game.players[0];
      expect(alice.cash).toBe(6);
      expect(ids(alice.loyalCustomers)).toEqual(['india-pale-ale', 'tokyo-extra-dry-lager']);
      expect(ids(game.board.thirstyCustomers)).toEqual(['czech-pilsner']);
      expect(game.board.faceDown).toEqual([]);
      expect(alice.readyBrewers).toBe(2);
      expect(game.board.spaces.serve).toBeNull();
      expect(game.currentPlayer).toBe(1);
    });

    it('Perfect with several brewers out: the player picks which one comes home', () => {
      let game = placeBrewer(withAliceBeers(fermented('recipe-10')), 'mash');
      game = placeBrewer(game, 'break');
      game = serve(placeBrewer(game, 'serve'), 'recipe-10', 'tokyo-extra-dry-lager');

      expect(game.step).toEqual({ type: 'returnBrewer', player: 0, job: 'serve' });
      expect(() => returnBrewer(game, 'break')).toThrow(/has no brewer on break/);
      game = returnBrewer(game, 'mash');
      expect(game.board.spaces.mash).toBeNull();
      expect(game.board.spaces.serve).toBe(0);
      expect(game.players[0].readyBrewers).toBe(1);
      expect(game.currentPlayer).toBe(1);
    });

    it("serves the player's own loyal customer, with their flavour bonus, keeping them loyal", () => {
      // India Pale Ale (yyyo, +$2 malty) and recipe-05 (yyyo, sweet + malty): Perfect $3 + $2.
      let game = placeBrewer(withAliceBeers(fermented('recipe-05')), 'serve');
      game = serve(game, 'recipe-05', 'india-pale-ale');

      expect(game.players[0].cash).toBe(5);
      expect(ids(game.players[0].loyalCustomers)).toEqual(['india-pale-ale']);
      expect(game.log).toContain(
        'Alice serves the light YYYO to India Pale Ale: Perfect. They pay $5 (including a $2 flavour bonus).'
      );
    });

    it("can't serve a face-down customer, or the opponent's loyal customer", () => {
      const game = placeBrewer(
        {
          ...withAliceBeers(fermented('recipe-10')),
          board: { ...completeFixtureSetup().board, faceDown: ['tokyo-extra-dry-lager'] },
        },
        'serve'
      );
      expect(() => serve(game, 'recipe-10', 'tokyo-extra-dry-lager')).toThrow(/can't be served/);
      expect(() => serve(game, 'recipe-10', 'munich-dark-lager')).toThrow(/can't be served/);
    });

    it("rejects a beer that isn't fermented yet", () => {
      const game = placeBrewer(
        withAliceBeers(fermented('recipe-10'), {
          recipe: recipe('recipe-02'),
          bottle: [y, null, null, null],
          contaminant: null,
        }),
        'serve'
      );
      expect(() => serve(game, 'recipe-02', 'tokyo-extra-dry-lager')).toThrow(/isn't fully fermented/);
    });

    it('caps cash at $49, the top of the printed cash track', () => {
      const game = withAliceBeers(fermented('recipe-10'));
      const rich = { ...game, players: [{ ...game.players[0], cash: 47 }, game.players[1]] } as GameState;
      expect(serve(placeBrewer(rich, 'serve'), 'recipe-10', 'tokyo-extra-dry-lager').players[0].cash).toBe(49);
    });
  });
});

describe('Mash, Flush, Advertise, Manage and Break', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // After setup the tin is brown x15, yellow, then the two displaced malts
  // (Alice's yellow, Bob's orange), then 4 hops. With Math.random pinned to 0,
  // every blind draw takes the first token.
  const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;
  const fermented = (id: string, contaminant: TokenType | null = null): Beer => ({
    recipe: recipe(id),
    bottle: [null, null, null, null],
    contaminant,
  });

  /** The fixture game after setup, with changes to Alice and the board. */
  function setUp(alice: Partial<GameState['players'][0]> = {}, board: Partial<GameState['board']> = {}): GameState {
    const game = completeFixtureSetup();
    return {
      ...game,
      players: [{ ...game.players[0], ...alice }, game.players[1]],
      board: { ...game.board, ...board },
    };
  }

  const emptyFirstColumn = (game: GameState) =>
    game.players[0].copper.map((column, c) => (c === 0 ? column.map(() => null) : column));

  describe('Mash', () => {
    it('fills every empty Copper slot by blind draw, column by column, bottom-up', () => {
      const game = setUp();
      const after = placeBrewer(
        { ...game, players: [{ ...game.players[0], copper: emptyFirstColumn(game) }, game.players[1]] },
        'mash'
      );

      expect(after.players[0].copper[0]).toEqual([b, b, b, b]);
      expect(after.board.tin).toHaveLength(18);
      expect(after.log).toContain('Alice mashes 4 tokens into their Copper.');
      expect(after.currentPlayer).toBe(1);
    });

    it('pours the discards back into the tin when it runs out, then carries on', () => {
      const game = setUp({}, { tin: [y], discard: [o, o, 'hops'] });
      const after = placeBrewer(
        { ...game, players: [{ ...game.players[0], copper: emptyFirstColumn(game) }, game.players[1]] },
        'mash'
      );

      expect(after.players[0].copper[0]).toEqual([y, o, o, 'hops']);
      expect(after.board.tin).toEqual([]);
      expect(after.board.discard).toEqual([]);
      expect(after.log).toContain('The tin ran out, so the discarded tokens go back in.');
    });

    it('fills the side tank after a Copper Upgrade', () => {
      const game = setUp({
        upgraded: true,
        copper: [...completeFixtureSetup().players[0].copper, [null, null, null, null]],
      });
      expect(placeBrewer(game, 'mash').players[0].copper[4]).toEqual([b, b, b, b]);
    });

    it('does nothing to a full Copper', () => {
      const after = placeBrewer(setUp(), 'mash');
      expect(after.players[0].copper).toEqual(completeFixtureSetup().players[0].copper);
      expect(after.log).toContain("Alice's Copper is already full.");
    });
  });

  describe('Break', () => {
    it('earns $1 and flips every customer face-up', () => {
      const after = placeBrewer(setUp({}, { faceDown: ['tokyo-extra-dry-lager', 'india-pale-ale'] }), 'break');
      expect(after.players[0].cash).toBe(1);
      expect(after.board.faceDown).toEqual([]);
      expect(after.log).toContain('Alice takes a break and earns $1. Every customer is thirsty again.');
    });
  });

  describe('Flush', () => {
    it('returns the discards to the tin, then swaps hops for malts the player picks from the tin', () => {
      let game = placeBrewer(setUp({}, { discard: [o, y] }), 'flush');
      expect(game.board.discard).toEqual([]);
      expect(game.board.tin).toHaveLength(24);
      expect(game.step).toEqual({ type: 'job', job: 'flush', space: 'flush', player: 0 });

      // Alice's hop is at (1,1).
      game = flush(game, [{ slot: { column: 1, slot: 1 }, malt: o }]);
      expect(game.players[0].copper[1]).toEqual([y, y, y, y].map((t, i) => (i === 1 ? o : t)));
      expect(count(game.board.tin, 'hops')).toBe(5);
      expect(count(game.board.tin, o)).toBe(1);
      expect(game.currentPlayer).toBe(1);
    });

    it('lets the player keep every hop', () => {
      const game = flush(placeBrewer(setUp(), 'flush'), []);
      expect(game.players[0].copper[1][1]).toBe('hops');
      expect(game.log).toContain('Alice keeps their hops.');
    });

    it("rejects swapping a malt, or for a malt the tin doesn't have", () => {
      const game = placeBrewer(setUp({}, { tin: [b, 'hops'] }), 'flush');
      expect(() => flush(game, [{ slot: { column: 0, slot: 0 }, malt: b }])).toThrow(/No hop/);
      expect(() => flush(game, [{ slot: { column: 1, slot: 1 }, malt: y }])).toThrow(/No yellow malt left/);
    });

    it('needs no choice without a hop in the Copper', () => {
      const noHop = setUp({ copper: completeFixtureSetup().players[0].copper.map((col) => col.map(() => y)) });
      const after = placeBrewer(noHop, 'flush');
      expect(after.step).toEqual({ type: 'place' });
      expect(after.currentPlayer).toBe(1);
    });
  });

  describe('Advertise', () => {
    it('needs a fully fermented, uncontaminated beer and $4 per loyal customer', () => {
      expect(getPlacementBlock(setUp({ cash: 10 }), 'advertise')).toBe('No fully fermented, uncontaminated beer');
      expect(getPlacementBlock(setUp({ cash: 10, beers: [fermented('recipe-02', 'hops')] }), 'advertise')).toBe(
        'No fully fermented, uncontaminated beer'
      );
      // Alice has 1 loyal customer: $4.
      expect(getPlacementBlock(setUp({ cash: 3, beers: [fermented('recipe-02')] }), 'advertise')).toBe(
        'Costs $4 ($4 per loyal customer)'
      );
      expect(getPlacementBlock(setUp({ cash: 4, beers: [fermented('recipe-02')] }), 'advertise')).toBeNull();
    });

    it('pays, draws a new thirsty customer, then wins a thirsty customer with no tasting or payment', () => {
      let game = placeBrewer(setUp({ cash: 5, beers: [fermented('recipe-02')] }), 'advertise');
      expect(game.players[0].cash).toBe(1);
      expect(ids(game.board.thirstyCustomers)).toEqual([
        'tokyo-extra-dry-lager',
        'czech-pilsner',
        'english-milk-stout',
      ]);
      expect(game.board.customerDeck).toHaveLength(7);

      game = advertise(game, 'recipe-02', 'czech-pilsner');
      const alice = game.players[0];
      expect(ids(alice.loyalCustomers)).toEqual(['india-pale-ale', 'czech-pilsner']);
      expect(alice.cash).toBe(1);
      expect(alice.beers).toEqual([]);
      expect(ids(alice.recipeHand)).toEqual(recipeIds(2, 2));
      expect(ids(game.board.thirstyCustomers)).toEqual(['tokyo-extra-dry-lager', 'english-milk-stout']);
      expect(game.currentPlayer).toBe(1);
    });

    it("can't win a face-down customer or one of the player's own loyal customers", () => {
      const game = placeBrewer(
        setUp({ cash: 5, beers: [fermented('recipe-02')] }, { faceDown: ['tokyo-extra-dry-lager'] }),
        'advertise'
      );
      expect(() => advertise(game, 'recipe-02', 'tokyo-extra-dry-lager')).toThrow(/isn't a thirsty customer/);
      expect(() => advertise(game, 'recipe-02', 'india-pale-ale')).toThrow(/isn't a thirsty customer/);
    });
  });

  describe('Manage', () => {
    it("can't be used without the money for an option", () => {
      expect(getPlacementBlock(setUp(), 'manage')).toBe("You can't afford or use any Manage option");
    });

    it('Hire Staff ($3): adds the third brewer, ready to work, once per player', () => {
      let game = manage(placeBrewer(setUp({ cash: 7 }), 'manage'), 'hireStaff');
      expect(game.players[0]).toMatchObject({ cash: 4, brewers: 3, readyBrewers: 2 });
      expect(game.board.supply.spareBrewers).toEqual([0, 1]);
      // Bob declines the Brewmaster's Brew (it starts on Manage).
      game = answerBrewmasterOffer(game, false);
      expect(manageBlock(game, 0, 'hireStaff')).toBe('Already hired');
    });

    it('Copper Upgrade ($4): opens an empty side tank, once per player', () => {
      const game = manage(placeBrewer(setUp({ cash: 9 }), 'manage'), 'upgrade');
      expect(game.players[0].cash).toBe(5);
      expect(game.players[0].upgraded).toBe(true);
      expect(game.players[0].copper[4]).toEqual([null, null, null, null]);
      expect(game.board.supply.upgradeTokens).toBe(1);
      expect(manageBlock(game, 0, 'upgrade')).toBe('Already upgraded');
      expect(
        manageBlock(
          {
            ...game,
            players: [game.players[0], { ...game.players[1], cash: 4 }],
            board: { ...game.board, supply: { ...game.board.supply, upgradeTokens: 0 } },
          },
          1,
          'upgrade'
        )
      ).toBe('No Upgrade tokens left');
    });

    it('3 Recipes ($2): one to reveal, one to keep, the third shuffled back', () => {
      let game = manage(placeBrewer(setUp({ cash: 2 }), 'manage'), 'research');
      expect(game.step).toEqual({
        type: 'research',
        player: 0,
        drawn: [recipe('recipe-09'), recipe('recipe-10'), recipe('recipe-11')],
      });
      expect(() => chooseResearch(game, 'recipe-09', 'recipe-09')).toThrow(/different recipes/);
      expect(() => chooseResearch(game, 'recipe-09', null)).toThrow(/one recipe to reveal and one to keep/);

      game = chooseResearch(game, 'recipe-09', 'recipe-10');
      expect(ids(game.board.revealedRecipes)).toEqual(recipeIds(4, 5, 6, 9));
      expect(ids(game.players[0].recipeHand)).toEqual(recipeIds(2, 10));
      expect(game.board.recipeDeck).toHaveLength(9);
      expect(ids(game.board.recipeDeck)).toContain('recipe-11');
      expect(game.players[0].cash).toBe(0);
      expect(game.step).toEqual({ type: 'brewmasterOffer', player: 1 });
    });

    it('3 Recipes with a single card left lets it go either way', () => {
      const game = manage(placeBrewer(setUp({ cash: 2 }, { recipeDeck: [recipe('recipe-09')] }), 'manage'), 'research');
      const after = chooseResearch(game, null, 'recipe-09');
      expect(ids(after.players[0].recipeHand)).toEqual(recipeIds(2, 9));
      expect(after.board.recipeDeck).toEqual([]);
    });

    it('Overtime ($1): takes back another brewer, straight away when there is only one', () => {
      let game = placeBrewer(setUp({ cash: 1 }), 'mash');
      game = placeBrewer(game, 'break');
      game = manage(placeBrewer(game, 'manage'), 'overtime');

      expect(game.board.spaces.mash).toBeNull();
      expect(game.board.spaces.manage).toBe(0);
      expect(game.players[0].readyBrewers).toBe(1);
      expect(game.step).toEqual({ type: 'brewmasterOffer', player: 1 });
    });

    it('Overtime with several brewers out: the player picks, but never the Manage brewer', () => {
      let game = setUp({ cash: 1, brewers: 3, readyBrewers: 3 });
      game = placeBrewer(game, 'mash');
      game = placeBrewer(game, 'break');
      game = placeBrewer(game, 'bottle');
      game = chooseFermentToken(bottle(game, 'recipe-02', 3, [0, 3, 1, 2]), 1);
      game = placeBrewer(game, 'flush');
      game = chooseFermentToken(flush(game, []), 0);
      game = manage(placeBrewer(game, 'manage'), 'overtime');

      expect(game.step).toEqual({ type: 'returnBrewer', player: 0, job: 'manage' });
      expect(() => returnBrewer(game, 'manage')).toThrow(/can come home/);
      game = returnBrewer(game, 'bottle');
      expect(game.board.spaces.bottle).toBeNull();
      expect(game.step).toEqual({ type: 'brewmasterOffer', player: 1 });
    });

    it('rejects an option the player can’t take', () => {
      const game = placeBrewer(setUp({ cash: 2 }), 'manage');
      expect(() => manage(game, 'upgrade')).toThrow(/Costs \$4/);
      expect(() => manage(game, 'overtime')).toThrow(/No other brewer/);
    });
  });
});

describe('the Rest phase, the end of the game and scoring', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;
  const customer = (id: string) => CUSTOMERS.find((c) => c.id === id)!;
  const fermented = (id: string): Beer => ({ recipe: recipe(id), bottle: [null, null, null, null], contaminant: null });

  /**
   * Ends the round: the current player sends their only ready brewer to Mash
   * (a no-op on the fixture's full Coppers) and nobody else has one left.
   */
  function endRound(game: GameState): GameState {
    const players = game.players.map((p, i) => ({
      ...p,
      readyBrewers: i === game.currentPlayer ? 1 : 0,
    })) as GameState['players'];
    return placeBrewer({ ...game, players }, 'mash');
  }

  it('runs the Rest phase in order: gather, flip, a new customer, a new recipe, then the Brewmaster works', () => {
    const game = completeFixtureSetup();
    const before: GameState = {
      ...game,
      board: { ...game.board, faceDown: ['tokyo-extra-dry-lager'], discard: [o, o] },
    };
    const after = endRound(before);

    expect(after.players.map((p) => p.readyBrewers)).toEqual([2, 2]);
    expect(Object.values(after.board.spaces).every((owner) => owner === null)).toBe(true);
    expect(after.board.faceDown).toEqual([]);
    expect(ids(after.board.thirstyCustomers)).toEqual(['tokyo-extra-dry-lager', 'czech-pilsner', 'english-milk-stout']);
    expect(ids(after.board.revealedRecipes)).toEqual(recipeIds(4, 5, 6, 9));
    expect(after.board.brewmaster).toBe('flush');
    expect(after.board.discard).toEqual([]);
    expect(after.board.tin).toHaveLength(before.board.tin.length + 2);

    const order = [
      'Every brewer has worked. Rest phase: the brewers come home and every customer is thirsty again.',
      'English Milk Stout arrives, thirsty.',
      'The Brewmaster moves to Flush.',
      '2 discarded tokens go back in the tin.',
      'Round 2 begins. Bob goes first.',
    ].map((entry) => after.log.indexOf(entry));
    expect(order.every((index, i) => index >= 0 && (i === 0 || index > order[i - 1]))).toBe(true);
    expect(after.round).toBe(2);
    expect(after.currentPlayer).toBe(1);
  });

  it('moves the Brewmaster Manage -> Flush -> Advertise -> Manage, drawing an extra customer and an extra recipe', () => {
    let game = endRound(completeFixtureSetup());
    expect(game.board.brewmaster).toBe('flush');
    expect(game.board.thirstyCustomers).toHaveLength(3);

    game = endRound(game);
    expect(game.board.brewmaster).toBe('advertise');
    // The Rest phase's customer, then the Brewmaster's.
    expect(ids(game.board.thirstyCustomers).slice(3)).toEqual(['russian-imperial-stout', 'belgian-blonde-ale']);

    game = endRound(game);
    expect(game.board.brewmaster).toBe('manage');
    expect(game.board.thirstyCustomers).toHaveLength(6);
    // The Rest phase's recipe, then the Brewmaster's.
    expect(ids(game.board.revealedRecipes)).toEqual(recipeIds(4, 5, 6, 9, 10, 11, 12));
  });

  it('plays one more full round after the round in which the last customer was drawn', () => {
    const game = completeFixtureSetup();
    let next = endRound({ ...game, board: { ...game.board, customerDeck: [customer('english-milk-stout')] } });

    expect(next.finalRound).toBe(2);
    expect(next.log).toContain('That was the last customer in the deck: round 2 will be the final round.');
    expect(next.log.at(-1)).toBe('Round 2 (the final round) begins. Bob goes first.');
    expect(next.phase).toBe('playing');

    next = endRound(next);
    expect(next.phase).toBe('scoring');
    expect(next.step).toBeNull();
    expect(next.currentPlayer).toBe(next.firstPlayer);
    expect(next.log).toContain('That was the final round. The game is over.');
  });

  it("counts an Advertise draw of the last customer: that round finishes, then there's one more", () => {
    const game = completeFixtureSetup();
    let next = placeBrewer(
      {
        ...game,
        players: [{ ...game.players[0], cash: 10, recipeHand: [], beers: [fermented('recipe-02')] }, game.players[1]],
        board: { ...game.board, customerDeck: [customer('english-milk-stout')] },
      },
      'advertise'
    );
    expect(next.finalRound).toBe(2);
    next = advertise(next, 'recipe-02', 'english-milk-stout');
    expect(next.phase).toBe('playing');
    expect(endRound(next).round).toBe(2);
  });

  /** Alice is one customer away from every customer being loyal, with a beer ready to Advertise. */
  function oneCustomerLeft(): GameState {
    const game = completeFixtureSetup();
    const bobs = ['munich-dark-lager'];
    const last = 'czech-pilsner';
    const alices = CUSTOMERS.filter((c) => c.id !== last && !bobs.includes(c.id));
    return {
      ...game,
      players: [
        { ...game.players[0], cash: 40, loyalCustomers: alices, recipeHand: [], beers: [fermented('recipe-02')] },
        { ...game.players[1], loyalCustomers: bobs.map(customer) },
      ],
      board: { ...game.board, customerDeck: [], thirstyCustomers: [customer(last)] },
    };
  }

  it('ends the game at once, mid-round, when every customer is loyal', () => {
    const game = advertise(placeBrewer(oneCustomerLeft(), 'advertise'), 'recipe-02', 'czech-pilsner');

    expect(game.phase).toBe('scoring');
    expect(game.step).toBeNull();
    expect(game.players[1].readyBrewers).toBe(2);
    expect(game.log).toContain('Every customer is loyal. The game is over.');
    expect(() => placeBrewer(game, 'mash')).toThrow();
  });

  it('has each player reveal one secret card, first player first, then scores the game', () => {
    const game = advertise(placeBrewer(oneCustomerLeft(), 'advertise'), 'recipe-02', 'czech-pilsner');
    // The fixture deals Alice reputation-3 (sweet) and -4 (Jamaica/USA), and Bob -5 and -6.
    expect(() => revealReputation(game, 'reputation-5')).toThrow(/isn't one of Alice's/);

    const alice = revealReputation(game, 'reputation-4');
    expect(alice.phase).toBe('scoring');
    expect(alice.currentPlayer).toBe(1);
    expect(alice.log).toContain('Alice reveals the Jamaica and USA card.');

    const done = revealReputation(alice, 'reputation-5');
    expect(done.phase).toBe('finished');
    // Shared card: malty, a 1 - 1 tie (Alice's recipe-02, Bob's recipe-03), so nobody gets it.
    // Alice leads Jamaica/USA 2 - 0; Bob's India/Russia/Japan card is Alice's 2 - 0, so it doesn't score.
    expect(done.result?.scores[0]).toMatchObject({ loyal: 11, publicBonus: 0, secretBonus: 1, total: 12 });
    expect(done.result?.scores[1]).toMatchObject({ loyal: 1, publicBonus: 0, secretBonus: 0, total: 1 });
    expect(done.result?.winner).toBe(0);
    expect(done.log.at(-1)).toBe('Final score Alice 12, Bob 1. Alice wins!');
    expect(() => revealReputation(done, 'reputation-3')).toThrow();
  });

  // -------------------------------------------------------------------------
  // A scripted full game: a simple bot plays both players from the dealt
  // fixture to the final score, using only legal moves the UI would offer.
  // -------------------------------------------------------------------------

  function botMove(game: GameState): GameState {
    if (game.phase === 'scoring') {
      return revealReputation(game, game.players[game.currentPlayer].reputation[0].id);
    }
    const step = game.step!;
    switch (step.type) {
      case 'place': {
        const me = game.players[game.currentPlayer];
        const preferred: SpaceId[] = ['serve', 'advertise', 'bottle'];
        if (me.copper.some((column) => column.includes(null))) preferred.push('mash');
        preferred.push('brew-1', 'brew-2', 'break', 'flush');
        const fallback = JOB_SPACES.map((space) => space.id).filter((id) => id !== 'manage');
        // Free spaces first: two bots displacing each other forever would never end the round.
        const open = [...preferred, ...fallback].filter((id) => getPlacementBlock(game, id) === null);
        const space = open.find((id) => game.board.spaces[id] === null) ?? open[0];
        if (!space) throw new Error('The bot has nowhere to go');
        return placeBrewer(game, space);
      }
      case 'brewmasterOffer':
        return answerBrewmasterOffer(game, false);
      case 'ferment': {
        const { player, recipeId } = step.queue[0];
        const beer = game.players[player].beers.find((b) => b.recipe.id === recipeId)!;
        return chooseFermentToken(
          game,
          beer.bottle.findIndex((token) => token !== null)
        );
      }
      case 'returnBrewer':
        return returnBrewer(game, returnableSpaces(game)[0]);
      case 'research':
        return chooseResearch(game, step.drawn[0].id, step.drawn[1]?.id ?? null);
      case 'job': {
        const me = game.players[step.player];
        switch (step.job) {
          case 'brew': {
            if (game.brew) return endBrew(game);
            for (let column = 0; column < me.copper.length; column++) {
              for (let slot = 0; slot < me.copper[column].length; slot++) {
                const [to] = getLegalTargets(me.copper, { column, slot });
                if (to) return brewSwap(game, { column, slot }, to);
              }
            }
            throw new Error('Brew was offered with no legal swap');
          }
          case 'bottle': {
            const card = me.recipeHand[0] ?? game.board.revealedRecipes[0];
            const column = bottleableColumns(me.copper)[0];
            return bottle(game, card.id, column, suggestArrangement(me.copper[column] as TokenType[], card.malts));
          }
          case 'serve': {
            const beer = me.beers.find(isFullyFermented)!;
            return serve(game, beer.recipe.id, servableCustomers(game, step.player)[0].id);
          }
          case 'advertise': {
            const beer = me.beers.find((b) => isFullyFermented(b) && !b.contaminant)!;
            const target = game.board.thirstyCustomers.find((c) => !game.board.faceDown.includes(c.id))!;
            return advertise(game, beer.recipe.id, target.id);
          }
          case 'flush':
            return flush(game, []);
          case 'manage':
            return manage(game, 'overtime');
          default:
            throw new Error(`The bot can't resolve ${step.job}`);
        }
      }
    }
  }

  /** Every token in the game, wherever it is: none should ever appear or vanish. */
  const tokensInPlay = (game: GameState): number =>
    game.board.tin.length +
    game.board.discard.length +
    game.players.reduce(
      (sum, p) =>
        sum +
        p.copper.flat().filter((token) => token !== null).length +
        p.beers.reduce((n, b) => n + b.bottle.filter((token) => token !== null).length + (b.contaminant ? 1 : 0), 0),
      0
    );

  it('plays a whole scripted game from the deal to the final score', () => {
    let game = completeFixtureSetup();
    const allTokens = Object.values(TOKEN_COUNTS).reduce((a, b) => a + b, 0);
    expect(tokensInPlay(game)).toBe(allTokens);
    let moves = 0;
    while (game.phase !== 'finished') {
      game = botMove(game);
      expect(tokensInPlay(game)).toBe(allTokens);
      if (++moves > 5000)
        throw new Error(
          `The scripted game never ended: round ${game.round}, ${JSON.stringify(game.step)} ${game.log.slice(-12).join(' | ')}`
        );
    }

    expect(game.board.customerDeck).toHaveLength(0);
    expect(game.round).toBe(game.finalRound);

    // Score it again by hand from the final state.
    const totals = game.players.map((player, i) => {
      const shared = soleLeader(game.players, game.board.publicReputation) === i ? 1 : 0;
      const secret = soleLeader(game.players, player.revealedReputation!) === i ? 1 : 0;
      return player.loyalCustomers.length + shared + secret;
    });
    expect(game.result?.scores.map((s) => s.total)).toEqual(totals);
    expect(game.players.map((p) => p.revealedReputation?.id)).toEqual(['reputation-3', 'reputation-5']);

    const expectedWinner =
      totals[0] !== totals[1]
        ? totals[0] > totals[1]
          ? 0
          : 1
        : game.players[0].cash !== game.players[1].cash
          ? game.players[0].cash > game.players[1].cash
            ? 0
            : 1
          : null;
    expect(game.result?.winner).toBe(expectedWinner);
    // This one is a 1 - 1 draw on customers, settled on cash.
    expect(game.result?.decidedBy).toBe('cash');
    // Pinned, so a rules change that alters this deterministic game shows up here.
    expect({
      round: game.round,
      totals,
      cash: game.players.map((p) => p.cash),
      winner: game.result?.winner,
    }).toMatchInlineSnapshot(`
     {
       "cash": [
         6,
         3,
       ],
       "round": 7,
       "totals": [
         1,
         1,
       ],
       "winner": 0,
     }
    `);
  });
});
