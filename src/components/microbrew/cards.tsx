import { Button } from '@/components/Button';
import { isFullyFermented, recipeName, type Beer } from '@/lib/microbrew/beer';
import type { BeerColour, Customer, MaltColour, Recipe, ReputationCard, TokenType } from '@/lib/microbrew/data';
import { cn } from '@/lib/utils';
import { TOKEN_LABELS, TokenChip } from './Copper';
import { activeTintClassName, mutedClassName, panelClassName } from './ui';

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

export function CustomerCard({
  customer,
  faceDown = false,
  className,
}: {
  customer: Customer;
  /** Not thirsty: flipped after a beer they didn't rate Perfect. */
  faceDown?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(panelClassName, 'space-y-2', faceDown && 'border-dashed', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">
          {customer.name}
          {faceDown && <span className={cn(mutedClassName, 'ml-2 font-normal')}>(not thirsty)</span>}
        </span>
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

const MALT_LETTER: Record<MaltColour, string> = { yellow: 'Y', orange: 'O', brown: 'B' };

interface BottleSpacesProps {
  /** The malt marked on each of the recipe's bottle spaces. */
  malts: readonly MaltColour[];
  /** The token on each space, or null once it has fermented away. */
  tokens: readonly (TokenType | null)[];
  /** Makes each space a button (e.g. to pick the token that ferments). */
  onSpaceClick?: (index: number) => void;
  isSpaceEnabled?: (index: number) => boolean;
  /** A short note under a space, e.g. what fermenting it would do. */
  caption?: (index: number) => string | null;
  selected?: number | null;
}

/** A recipe's 4 bottle spaces, each showing its marked malt and the token on it. */
export function BottleSpaces({ malts, tokens, onSpaceClick, isSpaceEnabled, caption, selected }: BottleSpacesProps) {
  return (
    <ol className="flex flex-wrap gap-2 list-none">
      {malts.map((malt, i) => {
        const token = tokens[i];
        const label = `Space ${i + 1} (marked ${TOKEN_LABELS[malt]}): ${token ? TOKEN_LABELS[token] : 'empty'}`;
        const note = caption?.(i);
        const face = (
          <>
            <span className="flex items-center justify-center h-7" aria-hidden="true">
              {token ? <TokenChip token={token} className="w-7 h-6" /> : <span className={mutedClassName}>-</span>}
            </span>
            <span className={cn('block text-xs', mutedClassName)} aria-hidden="true">
              on {MALT_LETTER[malt]}
            </span>
            {note && <span className="block text-xs font-medium">{note}</span>}
          </>
        );
        return (
          <li key={i}>
            {onSpaceClick ? (
              <Button
                variant="secondary"
                size="sm"
                aria-label={note ? `${label}. ${note}` : label}
                aria-pressed={selected === i}
                disabled={isSpaceEnabled ? !isSpaceEnabled(i) : false}
                onClick={() => onSpaceClick(i)}
                className={cn('flex-col !min-w-16 min-h-11', selected === i && activeTintClassName)}
              >
                {face}
              </Button>
            ) : (
              <span
                role="img"
                aria-label={label}
                className="flex flex-col items-center min-w-12 rounded-[var(--corner-sm)] border border-light-line dark:border-dark-line px-2 py-1"
              >
                {face}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** A bottled beer: its recipe, the tokens still fermenting and the contaminant area. */
export function BeerCard({ beer }: { beer: Beer }) {
  const ready = isFullyFermented(beer);
  return (
    <div className={cn(panelClassName, 'space-y-2')}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium first-letter:uppercase">{recipeName(beer.recipe)}</span>
        <span className="text-xs font-semibold">{ready ? 'Ready to serve' : 'Fermenting'}</span>
      </div>
      <BottleSpaces malts={beer.recipe.malts} tokens={beer.bottle} />
      <p className={cn('flex items-center gap-2', mutedClassName)}>
        Contaminant:{' '}
        {beer.contaminant ? (
          <>
            <TokenChip token={beer.contaminant} /> {TOKEN_LABELS[beer.contaminant]}
          </>
        ) : (
          'none'
        )}
      </p>
    </div>
  );
}
