import type { BeerColour, Flavour } from '@/lib/microbrew/data';
import type { JobId } from '@/lib/microbrew/brewery';
import { cn } from '@/lib/utils';

// Microbrew's own simple drawings (WEB-391): job icons, flavour icons, a
// bottle and a pint glass. They follow what the physical game shows, but are
// drawn from scratch, not taken from One Free Elephant's art. All are
// decorative: the text beside them says the same thing.

export const BEER_FILL: Record<BeerColour, string> = {
  light: 'fill-[var(--microbrew-beer-light)]',
  medium: 'fill-[var(--microbrew-beer-medium)]',
  dark: 'fill-[var(--microbrew-beer-dark)]',
};

// A pointy-topped hexagon badge in a 40 x 40 box, like the printed job spaces.
const BADGE = '20,2 36,11 36,29 20,38 4,29 4,11';

const JOB_GLYPHS: Record<JobId, React.ReactNode> = {
  // An arrow pouring down into the Copper.
  mash: <path d="M20 10v16m-6-6 6 6 6-6" />,
  // Two crossing arrows: tokens swapping.
  brew: <path d="M11 15h6l6 10h6m-3-3 3 3-3 3M11 25h6l6-10h6m-3-3 3 3-3 3" />,
  bottle: <path d="M18 9h4v5l3 4v12h-10V18l3-4z" />,
  // An arrow up and out: hops leaving the Copper.
  flush: <path d="M20 30V14m-6 6 6-6 6 6" />,
  // A newspaper.
  advertise: <path d="M12 12h16v16H12zM15 16h4v4h-4zM22 16h3m-3 4h3m-10 4h10" />,
  // Zz.
  break: <path d="M13 15h6l-6 7h6M21 21h6l-6 7h6" />,
  manage: <path d="M24 14c-1-2-7-2-7 1s7 2 7 5-6 3-7 1m3.5-10v16" />,
  // A beer mug.
  serve: <path d="M13 13h11v16H13zM24 17h3v7h-3M15 13c0-2 7-2 7 0" />,
};

export function JobIcon({ job, className }: { job: JobId; className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn('w-9 h-9 shrink-0', className)}>
      <polygon
        points={BADGE}
        className="fill-[var(--microbrew-customer-face)] stroke-[var(--microbrew-card-edge)]"
        strokeWidth={1.5}
      />
      <g
        fill="none"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-[var(--microbrew-card-edge)]"
      >
        {JOB_GLYPHS[job]}
      </g>
    </svg>
  );
}

const FLAVOUR_GLYPHS: Record<Flavour, React.ReactNode> = {
  // A flame.
  spicy: <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 1 1 2 2 2 3 1-2 1-5 1-7z" />,
  // An ear of barley.
  malty: (
    <>
      <path d="M12 21V6" fill="none" strokeWidth={1.5} />
      <ellipse cx="9.5" cy="9" rx="2" ry="3" transform="rotate(-30 9.5 9)" />
      <ellipse cx="14.5" cy="9" rx="2" ry="3" transform="rotate(30 14.5 9)" />
      <ellipse cx="9.5" cy="14" rx="2" ry="3" transform="rotate(-30 9.5 14)" />
      <ellipse cx="14.5" cy="14" rx="2" ry="3" transform="rotate(30 14.5 14)" />
      <ellipse cx="12" cy="4.5" rx="1.7" ry="2.6" />
    </>
  ),
  // A wrapped sweet.
  sweet: <path d="M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M8 12 3 8v8zm8 0 5-4v8z" />,
};

export function FlavourIcon({ flavour, className }: { flavour: Flavour; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn('inline-block w-4 h-4 fill-current stroke-current', className)}
    >
      {FLAVOUR_GLYPHS[flavour]}
    </svg>
  );
}

/** A beer bottle in the recipe's colour. */
export function BottleArt({ colour, className }: { colour: BeerColour; className?: string }) {
  return (
    <svg viewBox="0 0 24 60" aria-hidden="true" className={cn('h-14 w-auto', className)}>
      <path
        d="M9 2h6v14c0 3 6 6 6 12v28a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V28c0-6 6-9 6-12z"
        className={cn(BEER_FILL[colour], 'stroke-[var(--microbrew-card-edge)]')}
        strokeWidth={1.5}
      />
      <rect x="4.5" y="32" width="15" height="14" rx="1.5" className="fill-[var(--microbrew-customer-face)]" />
    </svg>
  );
}

/** A pint glass of the customer's beer colour, with a head of foam. */
export function GlassArt({ colour, className }: { colour: BeerColour; className?: string }) {
  return (
    <svg viewBox="0 0 40 48" aria-hidden="true" className={cn('h-14 w-auto', className)}>
      <path
        d="M7 10h26l-3 34H10z"
        className={cn(BEER_FILL[colour], 'stroke-[var(--microbrew-card-edge)]')}
        strokeWidth={1.5}
      />
      <path
        d="M6 11c0-4 4-6 7-5 2-3 8-3 10 0 3-2 9 0 10 5z"
        className="fill-[var(--microbrew-customer-face)] stroke-[var(--microbrew-card-edge)]"
        strokeWidth={1.5}
      />
    </svg>
  );
}
