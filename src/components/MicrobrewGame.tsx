'use client';

import { useState } from 'react';
import { useMicrobrewGame } from '@/hooks/useMicrobrewGame';
import { GameStart } from './microbrew/GameStart';
import { GameScreen } from './microbrew/GameScreen';
import { RulesModal } from './microbrew/RulesModal';
import { touchTargetsClassName } from './microbrew/ui';
import { cn } from '@/lib/utils';

interface MicrobrewGameProps {
  /** False on the live site until launch - see isMicrobrewPlayable. */
  playable: boolean;
}

export default function MicrobrewGame({ playable }: MicrobrewGameProps) {
  const { game, recipeBacks, announcements, startGame, ...actions } = useMicrobrewGame();
  // An overlay, not another screen (as in Regicide): opening the rules
  // mid-game leaves the game exactly where it was.
  const [showRules, setShowRules] = useState(false);
  const openRules = () => setShowRules(true);

  return (
    <div className={cn('w-full max-w-6xl mx-auto', touchTargetsClassName)}>
      {game && recipeBacks ? (
        <GameScreen
          game={game}
          recipeBacks={recipeBacks}
          announcements={announcements}
          actions={actions}
          onShowRules={openRules}
        />
      ) : (
        <GameStart onStartGame={playable ? startGame : undefined} onShowRules={openRules} />
      )}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
