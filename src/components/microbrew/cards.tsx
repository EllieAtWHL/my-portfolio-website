import type { BeerColour, Customer, Recipe, ReputationCard } from '@/lib/microbrew/data';
import { cn } from '@/lib/utils';
import { TokenChip } from './Copper';
import { mutedClassName, panelClassName } from './ui';

// Plain card faces for recipes, customers and reputation cards.

// The printed beer colours, from the --microbrew-* variables (variables.css).
const BEER_COLOUR_STYLES: Record<BeerColour, string> = {
  light: 'bg-[var(--microbrew-beer-light)] text-[var(--microbrew-beer-light-on)]',
  medium: 'bg-[var(--microbrew-beer-medium)] text-[var(--microbrew-beer-medium-on)]',
  dark: 'bg-[var(--microbrew-beer-dark)] text-[var(--microbrew-beer-dark-on)]',
};

export function BeerColourBadge({ colour }: { colour: BeerColour }) {
  return (
    <span
      className={cn(
        'inline-block rounded-[var(--corner-sm)] px-2 py-0.5 text-xs font-medium capitalize',
        BEER_COLOUR_STYLES[colour]
      )}
    >
      {colour}
    </span>
  );
}

export function RecipeCard({ recipe, className }: { recipe: Recipe; className?: string }) {
  const { perfect, smooth, rough, muddled } = recipe.payouts;
  return (
    <div className={cn(panelClassName, 'space-y-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex gap-1">
          {recipe.malts.map((malt, i) => (
            <TokenChip key={i} token={malt} />
          ))}
        </span>
        <BeerColourBadge colour={recipe.colour} />
      </div>
      <p className="text-sm">
        Perfect <span className={recipe.perfectStruckThrough ? 'line-through' : undefined}>${perfect}</span> · Smooth $
        {smooth} · Rough ${rough} · Muddled ${muddled}
      </p>
      {recipe.flavours.length > 0 && (
        <p className={cn(mutedClassName, 'first-letter:uppercase')}>{recipe.flavours.join(', ')}</p>
      )}
    </div>
  );
}

export function CustomerCard({ customer, className }: { customer: Customer; className?: string }) {
  return (
    <div className={cn(panelClassName, 'space-y-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{customer.name}</span>
        <BeerColourBadge colour={customer.colour} />
      </div>
      <p className="flex items-center gap-2 text-sm">
        <span className="flex gap-1">
          {customer.drink.map((malt, i) => (
            <TokenChip key={i} token={malt} />
          ))}
        </span>
        <span className={mutedClassName}>{customer.country}</span>
      </p>
      {customer.flavourBonus && (
        <p className={cn(mutedClassName, 'first-letter:uppercase')}>
          {customer.flavourBonus.flavour} bonus +${customer.flavourBonus.amount}
        </p>
      )}
    </div>
  );
}

export function reputationLabel(card: ReputationCard) {
  return card.type === 'flavour' ? `Flavour: ${card.flavour}` : `Regional: ${card.countries.join(', ')}`;
}
