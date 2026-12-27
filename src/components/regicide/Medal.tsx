import type { VictoryMedal } from '@/hooks/useRegicideGame';

export const MEDAL_ORDER: VictoryMedal[] = ['gold', 'silver', 'bronze'];

export const MEDAL_LABEL: Record<VictoryMedal, string> = {
  gold: 'Gold',
  silver: 'Silver',
  bronze: 'Bronze',
};

const MEDAL_COLOR: Record<VictoryMedal, string> = {
  gold: 'text-[var(--regicide-medal-gold)] dark:text-[var(--regicide-medal-gold-on-dark)]',
  silver: 'text-[var(--regicide-medal-silver)] dark:text-[var(--regicide-medal-silver-on-dark)]',
  bronze: 'text-[var(--regicide-medal-bronze)] dark:text-[var(--regicide-medal-bronze-on-dark)]',
};

export function MedalIcon({ medal, className = 'w-6 h-6' }: { medal: VictoryMedal; className?: string }) {
  return (
    <svg
      className={`flex-shrink-0 ${MEDAL_COLOR[medal]} ${className}`}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="15" r="6" strokeWidth={2} />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.5 10L5 3h4l3 6 3-6h4l-3.5 7" />
    </svg>
  );
}
