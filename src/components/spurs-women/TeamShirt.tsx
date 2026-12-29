import { useId, type ReactNode } from 'react';
import { getTeamColor } from '@/lib/utils/team-colors';
import type { KitPattern } from '@/lib/utils/kit-patterns';

// A generic kit shirt in a 32x32 box: the club's colours without its crest,
// which the fan site can't use (WEB-377).
export const SHIRT_PATH = 'M11 4 4 8l2.5 6 3-1.3V28h13V12.7l3 1.3L28 8l-7-4c-.6 2-2.6 3.3-5 3.3S11.6 6 11 4Z';

export const SHIRT_VIEWBOX_SIZE = 32;
const VIEWBOX_SIZE = SHIRT_VIEWBOX_SIZE;
const BAND = 2.75;

// Each pattern's shapes in the 32x32 box, filled with the secondary colour and
// clipped to the shirt (WEB-378, WEB-381). Plain has none. Also drawn on the
// team share card (src/lib/og/cards.tsx, WEB-318). The body runs from
// x 9.5 to 22.5, between the sleeves.
export const KIT_PATTERN_SHAPES: Record<Exclude<KitPattern, 'plain'>, ReactNode> = {
  stripes: [9, 14.5, 20].map((x) => <rect key={x} x={x} y={0} width={BAND} height={VIEWBOX_SIZE} />),
  hoops: [10, 15.5, 21].map((y) => <rect key={y} x={0} y={y} width={VIEWBOX_SIZE} height={BAND} />),
  halves: <rect x={16} y={0} width={16} height={VIEWBOX_SIZE} />,
  sleeves: (
    <>
      <rect x={0} y={0} width={9.5} height={VIEWBOX_SIZE} />
      <rect x={22.5} y={0} width={9.5} height={VIEWBOX_SIZE} />
    </>
  ),
  sash: <path d="M6 4h6l16 24h-6Z" />,
  centre_band: <rect x={12.5} y={0} width={7} height={VIEWBOX_SIZE} />,
  centre_stripe: <rect x={14.5} y={0} width={3} height={VIEWBOX_SIZE} />,
  chest_band: <rect x={0} y={11} width={VIEWBOX_SIZE} height={4.5} />,
};

interface TeamShirtProps {
  primaryColor?: string | null;
  secondaryColor?: string | null;
  /** The kit's pattern, drawn in the secondary colour. Default plain. */
  kitPattern?: KitPattern | null;
  /** Width and height in px. */
  size?: number;
  className?: string;
}

// Outline width in viewBox units: 1.5px at the 32px size, never under one
// unit (3px at 96px), so it reads at both sizes.
function outlineWidth(size: number) {
  return Math.max((1.5 * VIEWBOX_SIZE) / size, 1);
}

export default function TeamShirt({ primaryColor, secondaryColor, kitPattern, size = 32, className }: TeamShirtProps) {
  // Each shirt needs its own clipPath id, since several share a page.
  const clipId = `team-shirt-${useId()}`;
  const primary = getTeamColor(primaryColor || undefined);
  const secondary = getTeamColor(secondaryColor || undefined);
  // An unknown value (e.g. a stale cache) draws plain rather than nothing.
  const pattern =
    kitPattern && kitPattern in KIT_PATTERN_SHAPES
      ? KIT_PATTERN_SHAPES[kitPattern as keyof typeof KIT_PATTERN_SHAPES]
      : null;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      className={className}
      data-testid="team-shirt"
      data-kit-pattern={pattern ? kitPattern : 'plain'}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={SHIRT_PATH} />
        </clipPath>
      </defs>
      {/* The body and the kit pattern are filled inside the clip, so the
          pattern stays inside the shirt (WEB-378). */}
      <g clipPath={`url(#${clipId})`}>
        <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill={primary} />
        {pattern && (
          <g fill={secondary} data-testid="team-shirt-pattern">
            {pattern}
          </g>
        )}
      </g>
      {/* A patterned shirt already shows its secondary colour, so it gets a
          faint light outline instead, which keeps a dark kit visible on the
          dark cards. A CSS variable, so set as a style: SVG presentation
          attributes don't resolve var(). */}
      <path
        d={SHIRT_PATH}
        fill="none"
        stroke={pattern ? undefined : secondary}
        style={pattern ? { stroke: 'var(--spurs-text)', strokeOpacity: 0.45 } : undefined}
        strokeWidth={outlineWidth(size)}
        strokeLinejoin="round"
        data-testid="team-shirt-outline"
      />
    </svg>
  );
}
