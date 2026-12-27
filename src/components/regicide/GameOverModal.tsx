'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/Button';
import { ModalShell } from '@/components/ModalShell';
import type { VictoryMedal } from '@/hooks/useRegicideGame';
import { MEDAL_LABEL, MedalIcon } from './Medal';

interface GameOverModalProps {
  victory: boolean;
  // Only meaningful on a win - the solo rulebook's Jester-based grading
  medal: VictoryMedal;
  onRestart: () => void;
  onShowStats: () => void;
}

// An overlay rather than a card in the page flow: the win/lose card used to
// sit above the board and push the whole page taller, reintroducing the
// forced scroll the rest of this session's fixes were trying to eliminate.
// Dismissible via the close button, backdrop click, or Escape, so a player
// can inspect the finished board without being forced into Play Again -
// `isOpen` is local state (not tied to gameData.gameOver) so it resets fresh
// each time PlayArea mounts a new instance of this component for a new
// game-over.
export function GameOverModal({ victory, medal, onRestart, onShowStats }: GameOverModalProps) {
  const [isOpen, setIsOpen] = useState(true);
  const titleId = useId();

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      titleId={titleId}
      className="max-w-md text-center"
      headerClassName="-mt-2 -mr-2 mb-1"
    >
      <h3 id={titleId} className="text-2xl font-bold mb-2 flex items-center justify-center gap-2">
        {victory ? (
          <svg
            className="w-7 h-7 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l4 4 5-8 5 8 4-4-2 11H5L3 8z" />
          </svg>
        ) : (
          <svg
            className="w-7 h-7 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"
            />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 20v2h8v-2" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m12.5 17-.5-1-.5 1h1z" />
            <circle cx="9" cy="12" r="1" />
            <circle cx="15" cy="12" r="1" />
          </svg>
        )}
        {victory ? 'You won the game!' : 'Sorry, you lost'}
      </h3>
      {victory && (
        <p className="flex items-center justify-center gap-2 text-lg font-semibold">
          <MedalIcon medal={medal} />
          {MEDAL_LABEL[medal]} victory
        </p>
      )}
      <div className="flex justify-center gap-4 mt-4">
        <Button variant="primary" onClick={onRestart}>
          Play Again
        </Button>
        <Button variant="secondary" onClick={onShowStats}>
          View Stats
        </Button>
      </div>
    </ModalShell>
  );
}
