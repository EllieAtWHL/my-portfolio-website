'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  advertise,
  answerBrewmasterOffer,
  bottle,
  brewSwap,
  chooseFermentToken,
  chooseResearch,
  createNewGame,
  endBrew,
  flush,
  getRecipeBacks,
  manage,
  placeBrewer,
  returnBrewer,
  returnRecipe,
  revealReputation,
  serve,
  swapSetupHop,
  type GameState,
} from '@/lib/microbrew/game';
import type { BeerColour } from '@/lib/microbrew/data';

export type {
  BoardState,
  BrewmasterSpace,
  BrewState,
  Copper,
  CopperSlot,
  CopperToken,
  GamePhase,
  GameState,
  PlayerIndex,
  PlayerState,
  Step,
} from '@/lib/microbrew/game';

// Like useRegicideGame, this hook owns all game state and actions and is used
// exactly once, by MicrobrewGame. The rules themselves are pure functions in
// src/lib/microbrew/game.ts; this hook just holds the state and applies them.
export function useMicrobrewGame() {
  // `announceFrom`: where the last action's log entries start. One action can
  // log several events (a placement, then the opponent's automatic pass, then
  // a new round), and all of them are read out, not just the newest.
  const [state, setState] = useState<{ game: GameState | null; announceFrom: number }>({
    game: null,
    announceFrom: 0,
  });
  const { game } = state;

  const startGame = useCallback((playerOneName: string, playerTwoName: string) => {
    setState({ game: createNewGame(playerOneName, playerTwoName), announceFrom: 0 });
  }, []);

  /** Abandons the current game and returns to the start screen. */
  const resetGame = useCallback(() => setState({ game: null, announceFrom: 0 }), []);

  // Every game action is a pure (game, ...args) -> game transition; before a
  // game has started they do nothing.
  const actions = useMemo(() => {
    const wrap =
      <A extends unknown[]>(transition: (game: GameState, ...args: A) => GameState) =>
      (...args: A) =>
        setState((current) =>
          current.game ? { game: transition(current.game, ...args), announceFrom: current.game.log.length } : current
        );
    return {
      returnRecipe: wrap(returnRecipe),
      swapSetupHop: wrap(swapSetupHop),
      placeBrewer: wrap(placeBrewer),
      answerBrewmasterOffer: wrap(answerBrewmasterOffer),
      brewSwap: wrap(brewSwap),
      endBrew: wrap(endBrew),
      bottle: wrap(bottle),
      chooseFermentToken: wrap(chooseFermentToken),
      serve: wrap(serve),
      returnBrewer: wrap(returnBrewer),
      flush: wrap(flush),
      advertise: wrap(advertise),
      manage: wrap(manage),
      chooseResearch: wrap(chooseResearch),
      revealReputation: wrap(revealReputation),
    };
  }, []);

  /** Public: each player's recipe card backs (colour tiers), per player index. */
  const recipeBacks = useMemo<[BeerColour[], BeerColour[]] | null>(
    () => (game ? [getRecipeBacks(game.players[0]), getRecipeBacks(game.players[1])] : null),
    [game]
  );

  /** The log entries the last action added, newest last. */
  const announcements = useMemo(() => (game ? game.log.slice(state.announceFrom) : []), [game, state.announceFrom]);

  return { game, recipeBacks, announcements, startGame, resetGame, ...actions };
}

export type MicrobrewActions = Omit<
  ReturnType<typeof useMicrobrewGame>,
  'game' | 'recipeBacks' | 'announcements' | 'startGame'
>;
