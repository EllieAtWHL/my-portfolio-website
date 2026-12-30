import { Button } from '@/components/Button';
import { isFullyFermented, recipeName, type Beer } from '@/lib/microbrew/beer';
import type {
  BeerColour,
  Customer,
  Flavour,
  MaltColour,
  Recipe,
  ReputationCard,
  TokenType,
} from '@/lib/microbrew/data';
import { cn } from '@/lib/utils';
import { BottleArt, Flag, FlavourIcon, GlassArt } from './art';
import { TOKEN_LABELS, TokenChip } from './Copper';
import { activeTintClassName, mutedClassName, panelClassName } from './ui';

// Card faces and backs for recipes, customers and reputation cards, drawn as
// portrait board-game cards (WEB-391), plus a bottled beer.

// The printed beer colours, from the --microbrew-* variables (variables.css).
const BEER_COLOUR_STYLES: Record<BeerColour, string> = {
  light: 'bg-[var(--microbrew-beer-light)] text-[var(--microbrew-beer-light-on)]',
  medium: 'bg-[var(--microbrew-beer-medium)] text-[var(--microbrew-beer-medium-on)]',
  dark: 'bg-[var(--microbrew-beer-dark)] text-[var(--microbrew-beer-dark-on)]',
};

/** A portrait card: the shape every Microbrew card face and back shares. */
function CardFrame({
  className,
  children,
  label,
}: {
  className?: string;
  children: React.ReactNode;
  /** For a card back, which has no readable face: its accessible name. */
  label?: string;
}) {
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      className={cn(
        // No overflow-hidden: an aspect-ratio box only grows to fit its content when it isn't clipped.
        'relative flex flex-col aspect-[5/7] w-full rounded-[var(--corner-lg)] border-2 border-[var(--microbrew-card-edge)] shadow-md text-left',
        className
      )}
    >
      {children}
    </div>
  );
}

function FlavourList({ flavours }: { flavours: readonly Flavour[] }) {
  return (
    <ul className="flex flex-wrap gap-x-2 gap-y-0.5 list-none text-xs">
      {flavours.map((flavour) => (
        <li key={flavour} className="flex items-center gap-1 capitalize">
          <FlavourIcon flavour={flavour} />
          {flavour}
        </li>
      ))}
    </ul>
  );
}

/** A recipe card face: a dark card with a beer-coloured band, its 4 malts, a bottle and the payout table. */
export function RecipeCard({ recipe, className }: { recipe: Recipe; className?: string }) {
  const { perfect, smooth, rough, muddled } = recipe.payouts;
  return (
    <CardFrame
      className={cn('bg-[var(--microbrew-recipe-face)] text-[var(--microbrew-recipe-face-on)] max-w-44', className)}
    >
      <div
        className={cn(
          'flex items-center justify-between gap-1 px-2 py-1 text-xs font-semibold rounded-t-[calc(var(--corner-lg)-2px)]',
          BEER_COLOUR_STYLES[recipe.colour]
        )}
      >
        <span className="capitalize">{recipe.colour}</span>
        <span>
          Perfect <span className={recipe.perfectStruckThrough ? 'line-through' : undefined}>${perfect}</span>
        </span>
      </div>
      <div className="flex flex-1 items-center justify-center gap-2 px-2 py-1">
        <BottleArt colour={recipe.colour} />
        <span className="flex flex-col gap-0.5">
          {recipe.malts.map((malt, i) => (
            <TokenChip key={i} token={malt} className="w-5 h-[18px]" />
          ))}
        </span>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-2 px-2 text-xs">
        <dt>Smooth</dt>
        <dd className="font-semibold">${smooth}</dd>
        <dt>Rough</dt>
        <dd className="font-semibold">${rough}</dd>
        <dt>Muddled</dt>
        <dd className="font-semibold">${muddled}</dd>
      </dl>
      <div className="min-h-6 px-2 py-1">
        {recipe.flavours.length > 0 && <FlavourList flavours={recipe.flavours} />}
      </div>
    </CardFrame>
  );
}

/** A card back: Microbrew's own hex pattern (not the printed logo), with what kind of card it is. */
export function CardBack({ title, subtitle, className }: { title: string; subtitle?: string; className?: string }) {
  return (
    <CardFrame
      label={subtitle ? `${title}: ${subtitle}` : title}
      className={cn(
        'items-center justify-center gap-1 bg-[var(--microbrew-card-back)] text-[var(--microbrew-card-back-on)] bg-[radial-gradient(var(--microbrew-card-back-pattern)_2px,transparent_2.5px)] [background-size:12px_12px]',
        className
      )}
    >
      <span aria-hidden="true" className="text-sm font-bold tracking-wide uppercase">
        {title}
      </span>
      {subtitle && (
        <span aria-hidden="true" className="px-2 text-center text-xs">
          {subtitle}
        </span>
      )}
    </CardFrame>
  );
}

/** A small recipe card back, showing just its colour tier (which is public). */
export function RecipeBack({ colour }: { colour: BeerColour }) {
  return (
    <span
      className={cn(
        'inline-flex items-end justify-center w-12 h-16 rounded-[var(--corner-sm)] border-2 border-[var(--microbrew-card-edge)] pb-0.5 text-[10px] font-semibold capitalize',
        BEER_COLOUR_STYLES[colour]
      )}
    >
      {colour}
    </span>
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
  if (faceDown) {
    // The digital game still says who it is, so nobody has to remember.
    return <CardBack title="Not thirsty" subtitle={customer.name} className={cn('max-w-44', className)} />;
  }
  return (
    <CardFrame
      className={cn('bg-[var(--microbrew-customer-face)] text-[var(--microbrew-customer-face-on)] max-w-44', className)}
    >
      <div className="px-2 pt-1.5">
        <p className="text-sm font-bold leading-tight">{customer.name}</p>
        <p className="flex items-center gap-1 text-xs">
          <Flag country={customer.country} />
          {customer.country}
        </p>
      </div>
      <span className="flex gap-1 px-2 py-1">
        {customer.drink.map((malt, i) => (
          <TokenChip key={i} token={malt} className="w-5 h-[18px]" />
        ))}
      </span>
      {/* The slanted band across the middle of the printed card, with our own pint glass. */}
      <div className="flex flex-1 items-center justify-center bg-[var(--microbrew-customer-band)] [clip-path:polygon(0_18%,100%_0,100%_82%,0_100%)]">
        <GlassArt colour={customer.colour} />
      </div>
      <p className="min-h-6 px-2 py-1 text-xs">
        {customer.flavourBonus ? (
          <span className="flex items-center gap-1">
            <FlavourIcon flavour={customer.flavourBonus.flavour} />
            <span className="first-letter:uppercase">
              {customer.flavourBonus.flavour} bonus +${customer.flavourBonus.amount}
            </span>
          </span>
        ) : (
          <span className="inline-block first-letter:uppercase">{customer.colour} beer</span>
        )}
      </p>
    </CardFrame>
  );
}

/** A reputation card face: what it counts, for the player who alone has the most. */
export function ReputationCardFace({ card, className }: { card: ReputationCard; className?: string }) {
  return (
    <CardFrame
      className={cn(
        'items-center justify-center gap-2 p-2 text-center bg-[var(--microbrew-customer-face)] text-[var(--microbrew-customer-face-on)] max-w-36',
        className
      )}
    >
      <span className="text-xs font-semibold uppercase tracking-wide">Reputation</span>
      {card.type === 'flavour' ? (
        <>
          <FlavourIcon flavour={card.flavour} className="w-10 h-10" />
          <span className="text-sm font-bold capitalize">{card.flavour}</span>
          <span className="text-xs">Most {card.flavour} recipes</span>
        </>
      ) : (
        <>
          <ul className="list-none text-sm font-bold leading-tight">
            {card.countries.map((country) => (
              <li key={country} className="flex items-center justify-center gap-1">
                <Flag country={country} />
                {country}
              </li>
            ))}
          </ul>
          <span className="text-xs">Most loyal customers from here</span>
        </>
      )}
    </CardFrame>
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
