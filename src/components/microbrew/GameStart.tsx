'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/Button';
import { cn } from '@/lib/utils';

interface GameStartProps {
  /**
   * Omitted while the game isn't playable in this environment (see
   * isMicrobrewPlayable): Play is then disabled and the name inputs hidden.
   */
  onStartGame?: (playerOneName: string, playerTwoName: string) => void;
  /** Opens the rules. Available even before launch, while Play is disabled. */
  onShowRules: () => void;
}

// The site's inline link, and its form field (as on Contact Me): a 3:1 edge, and the focus ring in the active colour.
const linkClassName = 'highlight-link';
const inputClassName =
  'w-full px-3 py-2 rounded-[var(--corner-md)] border border-brand-light dark:border-dark-text-soft bg-light-panel dark:bg-dark-bg-1 text-neutral-gray dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-brand-dark dark:focus:ring-dark-highlight focus:border-transparent';
const softTextClassName = 'text-light-text-soft dark:text-dark-text-soft';

const DEFAULT_NAMES = ['Player One', 'Player Two'] as const;

export function GameStart({ onStartGame, onShowRules }: GameStartProps) {
  const [names, setNames] = useState<[string, string]>(['', '']);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onStartGame?.(names[0].trim() || DEFAULT_NAMES[0], names[1].trim() || DEFAULT_NAMES[1]);
  };

  return (
    <div className="text-center py-8">
      {/* Title Section */}
      <div className="mb-12">
        <h1 className="text-5xl md:text-7xl font-bold mb-4 tracking-tight">MICROBREW</h1>
        <div className={cn('text-xl md:text-2xl mb-4 font-light', softTextClassName)}>
          A Game of Crafting and Brewing
        </div>
        <p className={cn('max-w-2xl mx-auto mb-4', softTextClassName)}>
          Microbrew is a medium-weight worker placement / puzzle game hybrid for two players. Run rival breweries: mash
          malt, arrange your Copper, bottle and ferment your beer, then serve it to customers for cash and reputation.
        </p>
        <p className={cn('max-w-2xl mx-auto', softTextClassName)}>
          Microbrew was designed by Nigel and Sarah Kennington and Kickstarted by{' '}
          <a
            href="https://www.onefreeelephant.co.uk/"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClassName}
          >
            One Free Elephant
          </a>{' '}
          in May 2019. This is an unofficial fan-made digital version, and it isn&apos;t for sale. You can{' '}
          <a
            href="https://www.onefreeelephant.co.uk/Microbrew/"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClassName}
          >
            print and play your own copy or buy the physical game
          </a>
          .
        </p>
        <p className={cn('max-w-2xl mx-auto mt-4', softTextClassName)}>
          Why I built this: I really enjoyed playing Microbrew, but it&apos;s such a tiny game that I found the small
          pieces fiddly, and I thought it would work really well on a screen instead. There wasn&apos;t a digital
          version at the time, so having already built{' '}
          <Link href="/regicide" className={linkClassName}>
            Regicide
          </Link>
          , I decided to make my own.
        </p>
      </div>

      {/* Player names + Play button (2-player hot-seat) */}
      <form onSubmit={handleSubmit} className="flex flex-col items-center gap-3 mb-12">
        {onStartGame && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md mb-3 text-left">
            {DEFAULT_NAMES.map((placeholder, index) => (
              <div key={placeholder}>
                <label
                  htmlFor={`microbrew-player-${index + 1}`}
                  className="block text-sm font-semibold mb-1 form-label"
                >
                  {placeholder}&apos;s name
                </label>
                <input
                  id={`microbrew-player-${index + 1}`}
                  type="text"
                  maxLength={20}
                  autoComplete="off"
                  placeholder={placeholder}
                  value={names[index]}
                  onChange={(event) => {
                    const value = event.target.value;
                    setNames((current) => (index === 0 ? [value, current[1]] : [current[0], value]));
                  }}
                  className={inputClassName}
                />
              </div>
            ))}
          </div>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!onStartGame}
          icon={
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          }
          className="inline-flex items-center tracking-wide"
        >
          Play Game
        </Button>
        {!onStartGame && <p className={cn('text-sm', softTextClassName)}>Coming soon</p>}
        <Button type="button" variant="secondary" onClick={onShowRules}>
          How to play
        </Button>
      </form>
    </div>
  );
}
