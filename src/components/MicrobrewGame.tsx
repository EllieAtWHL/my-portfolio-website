'use client';

import { useMicrobrewGame } from '@/hooks/useMicrobrewGame';
import { GameStart } from './microbrew/GameStart';
import { GameScreen } from './microbrew/GameScreen';
import { touchTargetsClassName } from './microbrew/ui';
import { cn } from '@/lib/utils';

interface MicrobrewGameProps {
  /** False on the live site until launch - see isMicrobrewPlayable. */
  playable: boolean;
}

export default function MicrobrewGame({ playable }: MicrobrewGameProps) {
  const { game, recipeBacks, announcements, startGame, ...actions } = useMicrobrewGame();

  return (
    <div className={cn('w-full max-w-6xl mx-auto', touchTargetsClassName)}>
      {game && recipeBacks ? (
        <GameScreen game={game} recipeBacks={recipeBacks} announcements={announcements} actions={actions} />
      ) : (
        <GameStart onStartGame={playable ? startGame : undefined} />
      )}
    </div>
  );
}
