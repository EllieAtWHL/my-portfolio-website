'use client';

import { useState, useId } from 'react';
import { Card as UniversalCard } from '@/components/Card';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { formatDateWithMonthName } from '@/lib/utils/date';
import { DEFAULT_STATS, loadStats, saveStats, type GameStats } from '@/hooks/useRegicideGame';
import { MEDAL_LABEL, MEDAL_ORDER, MedalIcon } from './Medal';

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
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <UniversalCard className="max-w-2xl w-full max-h-[90vh] overflow-y-auto dark:!bg-dark-bg-1">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-dark-accent/20">
          <h2 id={titleId} className="text-3xl font-bold">
            Game Statistics
          </h2>
          <button
            onClick={onClose}
            className="p-2 bg-gray-100 dark:bg-dark-bg-2 text-gray-700 dark:text-dark-text rounded-xl hover:bg-gray-200 dark:hover:bg-dark-bg-1 transition-colors duration-200"
            aria-label="Close statistics"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Stats Content */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Games Played */}
            <UniversalCard padding="sm" className="dark:!bg-dark-bg-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-600 dark:text-gray-300 text-sm">Games Started</span>
                <span className="text-2xl font-bold">{stats.gamesStarted}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-dark-bg-1 rounded-full h-2">
                <div
                  className="bg-green-600 dark:bg-green-400 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(stats.gamesStarted * 10, 100)}%` }}
                />
              </div>
            </UniversalCard>

            {/* Games Won */}
            <UniversalCard padding="sm" className="dark:!bg-dark-bg-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-600 dark:text-gray-300 text-sm">Games Won</span>
                <span className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.gamesWon}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-dark-bg-1 rounded-full h-2">
                <div
                  className="bg-green-600 dark:bg-green-400 h-2 rounded-full transition-all duration-500"
                  style={
                    {
                      '--progress-width': `${stats.gamesStarted > 0 ? (stats.gamesWon / stats.gamesStarted) * 100 : 0}%`,
                      width: 'var(--progress-width)',
                    } as React.CSSProperties
                  }
                />
              </div>
            </UniversalCard>

            {/* Games Lost */}
            <UniversalCard padding="sm" className="dark:!bg-dark-bg-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-600 dark:text-gray-300 text-sm">Games Lost</span>
                <span className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.gamesLost}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-dark-bg-1 rounded-full h-2">
                <div
                  className="bg-red-600 dark:bg-red-400 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${stats.gamesStarted > 0 ? (stats.gamesLost / stats.gamesStarted) * 100 : 0}%` }}
                />
              </div>
            </UniversalCard>

            {/* Win Rate */}
            <UniversalCard padding="sm" className="dark:!bg-dark-bg-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-600 dark:text-gray-300 text-sm">Win Rate</span>
                <span className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{winRate}%</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-dark-bg-1 rounded-full h-2">
                <div
                  className="bg-yellow-600 dark:bg-yellow-400 h-2 rounded-full transition-all duration-500"
                  style={{ '--progress-width': `${winRate}%`, width: 'var(--progress-width)' } as React.CSSProperties}
                />
              </div>
            </UniversalCard>
          </div>

          {/* Medals - wins before WEB-78 weren't graded, so these can sum to
              less than Games Won */}
          <UniversalCard padding="sm" className="mb-6 dark:!bg-dark-bg-2">
            <span className="text-gray-600 dark:text-gray-300 text-sm block mb-2">Victory Medals</span>
            <div className="grid grid-cols-3 gap-4">
              {MEDAL_ORDER.map((medal) => (
                <div key={medal} className="flex flex-col items-center gap-1">
                  <MedalIcon medal={medal} className="w-7 h-7" />
                  <span className="text-xl font-bold leading-none">{stats[`${medal}Wins`]}</span>
                  <span className="text-sm text-gray-600 dark:text-gray-300">{MEDAL_LABEL[medal]}</span>
                </div>
              ))}
            </div>
          </UniversalCard>

          {/* Additional Info */}
          <UniversalCard padding="sm" className="mb-6 dark:!bg-dark-bg-2">
            <div>
              <span className="text-gray-600 dark:text-gray-300 text-sm block">Last Played</span>
              <span className="font-semibold">
                {stats.lastPlayed === 'Never' ? 'Never' : formatDateWithMonthName(stats.lastPlayed)}
              </span>
            </div>
          </UniversalCard>

          {/* Reset Button */}
          <div className="flex justify-center">
            <button
              onClick={resetStats}
              className="px-6 py-2 bg-red-600 text-white rounded-xl font-semibold
                       hover:bg-red-700 transform transition-all duration-200
                       hover:scale-105 active:scale-95 shadow-lg"
            >
              Reset Statistics
            </button>
          </div>
        </div>
      </UniversalCard>
    </div>
  );
}
