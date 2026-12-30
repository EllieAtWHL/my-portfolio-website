import { render, screen, within } from '@testing-library/react';
import { CustomerCard, RecipeBack, RecipeCard, ReputationCardFace } from '../microbrew/cards';
import { Brewery } from '../microbrew/Brewery';
import { CUSTOMERS, RECIPES, REPUTATION_CARDS } from '@/lib/microbrew/data';
import { createNewGame, returnRecipe, swapSetupHop } from '@/lib/microbrew/game';

const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;
const customer = (id: string) => CUSTOMERS.find((c) => c.id === id)!;

describe('Microbrew cards', () => {
  it('shows a recipe card with its band, malts, payouts and flavours', () => {
    const card = recipe('recipe-02');
    render(<RecipeCard recipe={card} />);

    expect(screen.getByText('Perfect', { exact: false })).toHaveTextContent(`Perfect $${card.payouts.perfect}`);
    expect(screen.getByText('Smooth').nextSibling).toHaveTextContent(`$${card.payouts.smooth}`);
    expect(screen.getByText('Muddled').nextSibling).toHaveTextContent(`$${card.payouts.muddled}`);
    expect(screen.getAllByRole('img')).toHaveLength(card.malts.length);
    for (const flavour of card.flavours) expect(screen.getByText(flavour)).toBeInTheDocument();
  });

  it('shows a customer face up, and as a named card back when not thirsty', () => {
    const { rerender } = render(<CustomerCard customer={customer('munich-dark-lager')} />);
    expect(screen.getByText('Munich Dark Lager')).toBeInTheDocument();
    // The country is written out, with its flag beside it.
    expect(screen.getByText('Germany').querySelector('svg')).toBeInTheDocument();
    expect(screen.getByText(/bonus \+\$2/)).toBeInTheDocument();

    rerender(<CustomerCard customer={customer('munich-dark-lager')} faceDown />);
    expect(screen.getByRole('img', { name: 'Not thirsty: Munich Dark Lager' })).toBeInTheDocument();
    expect(screen.queryByText('Germany')).not.toBeInTheDocument();
  });

  it('shows what each kind of reputation card counts', () => {
    const flavour = REPUTATION_CARDS.find((c) => c.type === 'flavour')!;
    const regional = REPUTATION_CARDS.find((c) => c.type === 'regional')!;
    const { rerender } = render(<ReputationCardFace card={flavour} />);
    expect(screen.getByText(/^Most .* recipes$/)).toBeInTheDocument();

    rerender(<ReputationCardFace card={regional} />);
    expect(screen.getByText('Most loyal customers from here')).toBeInTheDocument();
    if (regional.type === 'regional') {
      for (const country of regional.countries) expect(screen.getByText(country)).toBeInTheDocument();
    }
  });

  it('shows a recipe back with only its colour tier', () => {
    render(<RecipeBack colour="medium" />);
    expect(screen.getByText('medium')).toBeInTheDocument();
  });
});

describe('Brewery', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function playing() {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    let game = createNewGame('Alice', 'Bob');
    game = returnRecipe(game, 'recipe-07');
    game = swapSetupHop(game, { column: 1, slot: 1 });
    return swapSetupHop(game, { column: 2, slot: 1 });
  }

  it('lays out every space with the Manage price list and where the Brewmaster is', () => {
    render(<Brewery game={playing()} />);

    expect(screen.getAllByRole('group')).toHaveLength(9);
    expect(screen.getByRole('group', { name: 'Manage: Empty · Brewmaster' })).toBeInTheDocument();
    const prices = screen.getByLabelText('Manage prices');
    expect(within(prices).getByText('$1').nextSibling).toHaveTextContent('Overtime');
    expect(within(prices).getByText('$4').nextSibling).toHaveTextContent('Copper Upgrade');
    expect(screen.getByText(/The Brewmaster is on Manage/)).toBeInTheDocument();
  });

  it('makes each space a button while a brewer is being placed', () => {
    render(<Brewery game={playing()} onPlace={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Mash: Empty' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /^Serve: Empty\. / })).toBeDisabled();
  });
});
