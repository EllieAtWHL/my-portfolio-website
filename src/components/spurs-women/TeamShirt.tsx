import { useId } from 'react';
import { getTeamColor } from '@/lib/utils/team-colors';

// A generic kit shirt in a 32x32 box: the club's colours without its crest,
// which the fan site can't use (WEB-377).
export const SHIRT_PATH = 'M11 4 4 8l2.5 6 3-1.3V28h13V12.7l3 1.3L28 8l-7-4c-.6 2-2.6 3.3-5 3.3S11.6 6 11 4Z';

const VIEWBOX_SIZE = 32;

interface TeamShirtProps {
  primaryColor?: string | null;
  secondaryColor?: string | null;
  /** Width and height in px. */
  size?: number;
  className?: string;
}

// Outline width in viewBox units: 1.5px at the 32px size, never under one
// unit (3px at 96px), so it reads at both sizes.
function outlineWidth(size: number) {
  return Math.max((1.5 * VIEWBOX_SIZE) / size, 1);
}

export default function TeamShirt({ primaryColor, secondaryColor, size = 32, className }: TeamShirtProps) {
  // Each shirt needs its own clipPath id, since several share a page.
  const clipId = `team-shirt-${useId()}`;
  const primary = getTeamColor(primaryColor || undefined);
  const secondary = getTeamColor(secondaryColor || undefined);

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      className={className}
      data-testid="team-shirt"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={SHIRT_PATH} />
        </clipPath>
      </defs>
      {/* The body is filled inside the clip so a kit pattern (WEB-378) can be
          drawn over it in this group and stay inside the shirt. */}
      <g clipPath={`url(#${clipId})`}>
        <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill={primary} />
      </g>
      <path
        d={SHIRT_PATH}
        fill="none"
        stroke={secondary}
        strokeWidth={outlineWidth(size)}
        strokeLinejoin="round"
        data-testid="team-shirt-outline"
      />
    </svg>
  );
}
