'use client';

import { useState, useId } from 'react';
import { Button } from '@/components/Button';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { formatDateWithMonthName } from '@/lib/utils/date';
import { DEFAULT_STATS, loadStats, saveStats, type GameStats } from '@/hooks/useRegicideGame';
import { MEDAL_LABEL, MEDAL_ORDER, MedalIcon } from './Medal';

// A stat tile inside the dialog: a flat box with a 1px decorative edge, on
// the dialog's own panel. A bar's track, and the fills by meaning: started
// and won in the brand colour, lost in the alert colour, win rate in amber.
const STAT_TILE = 'rounded-[var(--card-radius)] border border-light-line dark:border-dark-line p-4';
const BAR_TRACK = 'w-full bg-light-line dark:bg-dark-bg-1 rounded-full h-2';
const BRAND_FILL = 'bg-brand-dark dark:bg-dark-accent h-2 rounded-full transition-all duration-500';

interface StatsScreenProps {
  onClose: () => void;
}

export function StatsScreen({ onClose }: StatsScreenProps) {
  // A lazy initializer is safe here: StatsScreen only mounts after a click,
  // never on the server render, so there's no hydration mismatch to avoid.
  const [stats, setStats] = useState<GameStats>(loadStats);

  const winRate = stats.gamesStarted > 0 ? Math.round((stats.gamesWon / stats.gamesStarted) * 100) : 0;

  const resetStats = () => {
    saveStats({ ...DEFAULT_STATS });
    setStats({ ...DEFAULT_STATS });
  };

  const titleId = useId();
  // StatsScreen is only ever mounted while shown (RegicideGame swaps it in
  // via a `gameState === 'stats'` conditional), so there's no isOpen prop.
  const containerRef = useFocusTrap<HTMLDivElement>(true, onClose);

  return (
    <div
      ref={containerRef}
      className="modal-overlay p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      {/* The site's shared dialog surface, as GameOverModal and RulesModal use. */}
      <div className="modal-content w-full max-w-2xl">
        {/* Header */}
        <div className="flex justify-between items-center pb-4 mb-6 border-b border-light-line dark:border-dark-line">
          <h2 id={titleId} className="m-0 text-3xl font-bold">
            Game Statistics
          </h2>
          <Button variant="ghost" size="xs" type="button" onClick={onClose} aria-label="Close statistics">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        </div>

        {/* Stats Content */}
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Games Played */}
            <div className={STAT_TILE}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-light-text-soft dark:text-dark-text-soft text-sm">Games Started</span>
                <span className="text-2xl font-bold">{stats.gamesStarted}</span>
              </div>
              <div className={BAR_TRACK}>
                <div className={BRAND_FILL} style={{ width: `${Math.min(stats.gamesStarted * 10, 100)}%` }} />
              </div>
            </div>

            {/* Games Won */}
            <div className={STAT_TILE}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-light-text-soft dark:text-dark-text-soft text-sm">Games Won</span>
                <span className="text-2xl font-bold text-brand-dark dark:text-dark-accent">{stats.gamesWon}</span>
              </div>
              <div className={BAR_TRACK}>
                <div
                  className={BRAND_FILL}
                  style={
                    {
                      '--progress-width': `${stats.gamesStarted > 0 ? (stats.gamesWon / stats.gamesStarted) * 100 : 0}%`,
                      width: 'var(--progress-width)',
                    } as React.CSSProperties
                  }
                />
              </div>
            </div>

            {/* Games Lost */}
            <div className={STAT_TILE}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-light-text-soft dark:text-dark-text-soft text-sm">Games Lost</span>
                <span className="text-2xl font-bold text-light-alert dark:text-dark-alert">{stats.gamesLost}</span>
              </div>
              <div className={BAR_TRACK}>
                <div
                  className="bg-[var(--light-alert)] dark:bg-[var(--dark-alert)] h-2 rounded-full transition-all duration-500"
                  style={{ width: `${stats.gamesStarted > 0 ? (stats.gamesLost / stats.gamesStarted) * 100 : 0}%` }}
                />
              </div>
            </div>

            {/* Win Rate */}
            <div className={STAT_TILE}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-light-text-soft dark:text-dark-text-soft text-sm">Win Rate</span>
                <span className="text-2xl font-bold">{winRate}%</span>
              </div>
              <div className={BAR_TRACK}>
                <div
                  className="bg-[var(--warning-text)] dark:bg-[var(--warning-accent)] h-2 rounded-full transition-all duration-500"
                  style={{ '--progress-width': `${winRate}%`, width: 'var(--progress-width)' } as React.CSSProperties}
                />
              </div>
            </div>
          </div>

          {/* Medals - wins before WEB-78 weren't graded, so these can sum to
              less than Games Won */}
          <div className={`${STAT_TILE} mb-6`}>
            <span className="text-light-text-soft dark:text-dark-text-soft text-sm block mb-2">Victory Medals</span>
            <div className="grid grid-cols-3 gap-4">
              {MEDAL_ORDER.map((medal) => (
                <div key={medal} className="flex flex-col items-center gap-1">
                  <MedalIcon medal={medal} className="w-7 h-7" />
                  <span className="text-xl font-bold leading-none">{stats[`${medal}Wins`]}</span>
                  <span className="text-sm text-light-text-soft dark:text-dark-text-soft">{MEDAL_LABEL[medal]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Additional Info */}
          <div className={`${STAT_TILE} mb-6`}>
            <div>
              <span className="text-light-text-soft dark:text-dark-text-soft text-sm block">Last Played</span>
              <span className="font-semibold">
                {stats.lastPlayed === 'Never' ? 'Never' : formatDateWithMonthName(stats.lastPlayed)}
              </span>
            </div>
          </div>

          {/* Reset Button */}
          <div className="flex justify-center">
            {/* Secondary, not primary: resetting isn't the dialog's main action. */}
            <Button variant="secondary" type="button" onClick={resetStats}>
              Reset Statistics
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
