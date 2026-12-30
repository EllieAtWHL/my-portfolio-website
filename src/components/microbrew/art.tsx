import { useId } from 'react';
import type { BeerColour, Country, Flavour } from '@/lib/microbrew/data';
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

// Country flags, simplified: the stripes, crosses and discs that make each
// one recognisable, at a uniform 3:2. Decorative: the country name is always
// written beside it.
const RED = 'fill-[var(--microbrew-flag-red)]';
const WHITE = 'fill-[var(--microbrew-flag-white)]';
const BLUE = 'fill-[var(--microbrew-flag-blue)]';
const NAVY = 'fill-[var(--microbrew-flag-navy)]';
const GREEN = 'fill-[var(--microbrew-flag-green)]';
const GOLD = 'fill-[var(--microbrew-flag-gold)]';
const BLACK = 'fill-[var(--microbrew-flag-black)]';
const ORANGE = 'fill-[var(--microbrew-flag-orange)]';

const bands = (fills: string[], vertical: boolean) =>
  fills.map((fill, i) =>
    vertical ? (
      <rect key={i} x={i * 10} y="0" width="10" height="20" className={fill} />
    ) : (
      <rect key={i} x="0" y={(i * 20) / fills.length} width="30" height={20 / fills.length + 0.01} className={fill} />
    )
  );

const FLAGS: Record<Country, React.ReactNode> = {
  Belgium: bands([BLACK, GOLD, RED], true),
  Ireland: bands([GREEN, WHITE, ORANGE], true),
  Germany: bands([BLACK, RED, GOLD], false),
  Russia: bands([WHITE, BLUE, RED], false),
  India: (
    <>
      {bands([ORANGE, WHITE, GREEN], false)}
      <circle cx="15" cy="10" r="2.6" fill="none" strokeWidth="0.8" className="stroke-[var(--microbrew-flag-navy)]" />
    </>
  ),
  Japan: (
    <>
      <rect width="30" height="20" className={WHITE} />
      <circle cx="15" cy="10" r="6" className={RED} />
    </>
  ),
  England: (
    <>
      <rect width="30" height="20" className={WHITE} />
      <rect x="12.5" y="0" width="5" height="20" className={RED} />
      <rect x="0" y="7.5" width="30" height="5" className={RED} />
    </>
  ),
  Scotland: (
    <>
      <rect width="30" height="20" className={BLUE} />
      <path d="M0 0 30 20M30 0 0 20" strokeWidth="4" className="stroke-[var(--microbrew-flag-white)]" />
    </>
  ),
  Jamaica: (
    <>
      <path d="M0 0h30L15 10zM0 20h30L15 10z" className={GREEN} />
      <path d="M0 0v20l15-10zM30 0v20L15 10z" className={BLACK} />
      <path d="M0 0 30 20M30 0 0 20" strokeWidth="3" className="stroke-[var(--microbrew-flag-gold)]" />
    </>
  ),
  Czechia: (
    <>
      <rect width="30" height="10" className={WHITE} />
      <rect y="10" width="30" height="10" className={RED} />
      <path d="M0 0v20l15-10z" className={BLUE} />
    </>
  ),
  USA: (
    <>
      {bands([RED, WHITE, RED, WHITE, RED, WHITE, RED], false)}
      <rect width="13" height="11.43" className={NAVY} />
      {[2.5, 6.5, 10.5].flatMap((x) =>
        [2.5, 5.7, 8.9].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" className={WHITE} />)
      )}
    </>
  ),
};

export function Flag({ country, className }: { country: Country; className?: string }) {
  // A flag can appear several times on a page, so each needs its own clip id.
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 30 20"
      aria-hidden="true"
      className={cn('inline-block h-3 w-[18px] shrink-0 rounded-[2px]', className)}
    >
      <clipPath id={clipId}>
        <rect width="30" height="20" rx="2" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>{FLAGS[country]}</g>
      <rect
        width="30"
        height="20"
        rx="2"
        fill="none"
        strokeWidth="1"
        className="stroke-[var(--microbrew-card-edge)] opacity-40"
      />
    </svg>
  );
}
