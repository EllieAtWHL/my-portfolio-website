import { fireEvent, render, screen } from '@testing-library/react';
import { GameScreen } from '../microbrew/GameScreen';
import type { MicrobrewActions } from '@/hooks/useMicrobrewGame';
import { CUSTOMERS, RECIPES } from '@/lib/microbrew/data';
import {
  advertise,
  createNewGame,
  getRecipeBacks,
  placeBrewer,
  returnRecipe,
  revealReputation,
  swapSetupHop,
  type GameState,
} from '@/lib/microbrew/game';

// The end of the game on screen, from the deterministic fixture in
// src/lib/microbrew/__tests__/game.test.ts: Alice holds reputation-3 (sweet)
// and -4 (Jamaica/USA), Bob -5 (India/Russia/Japan) and -6, and the shared
// card is malty. Alice makes every customer loyal with an Advertise.

function gameOver(): GameState {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  let game = createNewGame('Alice', 'Bob');
  game = returnRecipe(game, 'recipe-07');
  game = swapSetupHop(game, { column: 1, slot: 1 });
  game = swapSetupHop(game, { column: 2, slot: 1 });
  const bobs = CUSTOMERS.filter((c) => c.id === 'munich-dark-lager');
  const alices = CUSTOMERS.filter((c) => c.id !== 'czech-pilsner' && c.id !== 'munich-dark-lager');
  const beer = {
    recipe: RECIPES.find((r) => r.id === 'recipe-02')!,
    bottle: [null, null, null, null],
    contaminant: null,
  };
  game = {
    ...game,
    players: [
      { ...game.players[0], cash: 40, loyalCustomers: alices, recipeHand: [], beers: [beer] },
      { ...game.players[1], loyalCustomers: bobs },
    ],
    board: {
      ...game.board,
      customerDeck: [],
      thirstyCustomers: CUSTOMERS.filter((c) => c.id === 'czech-pilsner'),
    },
  };
  return advertise(placeBrewer(game, 'advertise'), 'recipe-02', 'czech-pilsner');
}

function renderScreen(game: GameState, actions: Partial<MicrobrewActions> = {}) {
  const all = { resetGame: jest.fn(), revealReputation: jest.fn(), ...actions } as unknown as MicrobrewActions;
  render(
    <GameScreen
      game={game}
      recipeBacks={[getRecipeBacks(game.players[0]), getRecipeBacks(game.players[1])]}
      announcements={[]}
      actions={all}
      onShowRules={jest.fn()}
    />
  );
  return all;
}

describe('Microbrew scoring screens', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps the revealing player's secret cards hidden until they ask, then says which would score", () => {
    const actions = renderScreen(gameOver());

    expect(screen.getByRole('heading', { name: 'Final scoring' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Reveal / })).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Show my cards' })[0]);
    expect(screen.getByText(/you have 2\. You lead alone, so it would score\./)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reveal Regional: Jamaica, USA' }));
    expect(actions.revealReputation).toHaveBeenCalledWith('reputation-4');
  });

  it('shows the final scores and the winner', () => {
    const finished = revealReputation(revealReputation(gameOver(), 'reputation-4'), 'reputation-5');
    renderScreen(finished);

    expect(screen.getByRole('heading', { name: 'Game over' })).toBeInTheDocument();
    expect(screen.getByText('Alice wins!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument();
    const total = screen.getByRole('row', { name: /^Total/ });
    expect(total).toHaveTextContent('Total121');
    expect(screen.getByRole('row', { name: /^Revealed secret card/ })).toHaveTextContent(
      'Regional: Jamaica, USA: +1 (2)'
    );
  });
});
