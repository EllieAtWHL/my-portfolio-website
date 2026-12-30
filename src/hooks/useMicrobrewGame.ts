'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  answerBrewmasterOffer,
  brewSwap,
  createNewGame,
  endBrew,
  getRecipeBacks,
  placeBrewer,
  returnRecipe,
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
  const [game, setGame] = useState<GameState | null>(null);

  const startGame = useCallback((playerOneName: string, playerTwoName: string) => {
    setGame(createNewGame(playerOneName, playerTwoName));
  }, []);

  /** Abandons the current game and returns to the start screen. */
  const resetGame = useCallback(() => setGame(null), []);

  // Every game action is a pure (game, ...args) -> game transition; before a
  // game has started they do nothing.
  const actions = useMemo(() => {
    const wrap =
      <A extends unknown[]>(transition: (game: GameState, ...args: A) => GameState) =>
      (...args: A) =>
        setGame((current) => (current ? transition(current, ...args) : current));
    return {
      returnRecipe: wrap(returnRecipe),
      swapSetupHop: wrap(swapSetupHop),
      placeBrewer: wrap(placeBrewer),
      answerBrewmasterOffer: wrap(answerBrewmasterOffer),
      brewSwap: wrap(brewSwap),
      endBrew: wrap(endBrew),
    };
  }, []);

  /** Public: each player's recipe card backs (colour tiers), per player index. */
  const recipeBacks = useMemo<[BeerColour[], BeerColour[]] | null>(
    () => (game ? [getRecipeBacks(game.players[0]), getRecipeBacks(game.players[1])] : null),
    [game]
  );

  return { game, recipeBacks, startGame, resetGame, ...actions };
}

export type MicrobrewActions = Omit<ReturnType<typeof useMicrobrewGame>, 'game' | 'recipeBacks' | 'startGame'>;
