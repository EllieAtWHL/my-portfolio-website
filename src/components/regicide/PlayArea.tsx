'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Card as UniversalCard } from '@/components/Card';
import { Card as GameCard } from './Card';
import { Deck } from './Deck';
import { GameControls } from './GameControls';
import { GameOverModal } from './GameOverModal';
import { RulesIconButton } from './RulesIconButton';
import { StatsIconButton } from './StatsIconButton';
import { ToastContainer } from './ToastContainer';
import { useToasts } from '@/hooks/useToasts';
import {
  calculateAttackDamage,
  compareHandCards,
  SUIT_POWER_LABEL,
  victoryMedal,
  type GameData,
  type GameMessage,
} from '@/hooks/useRegicideGame';

// An empty pile or play slot: a card-sized inset with a dashed decorative edge.
const EMPTY_SLOT =
  'w-28 h-40 bg-[var(--bg-light-1)] dark:bg-dark-bg-1 rounded-[var(--card-radius)] border-2 border-dashed border-light-line dark:border-dark-line flex items-center justify-center';
const SOFT_TEXT = 'text-light-text-soft dark:text-dark-text-soft';
// A stat bar's track and its two fills: the royal's attack (warning amber)
// and health (alert red). The amber is the darker --warning-text in light
// mode, for 3:1 against the track.
const BAR_TRACK = 'w-full bg-light-line dark:bg-dark-bg-1 rounded-full h-1.5';

interface PlayAreaProps {
  gameData?: GameData;
  onShowStats: () => void;
  onShowRules: () => void;
  selectHandCard: (index: number) => void;
  attack: () => void;
  useJester: () => void;
  undo: () => void;
  canUndo: boolean;
  onRestart: () => void;
}

export function PlayArea({
  gameData,
  onShowStats,
  onShowRules,
  selectHandCard,
  attack,
  useJester,
  undo,
  canUndo,
  onRestart,
}: PlayAreaProps) {
  const { toasts, push, dismiss } = useToasts();
  const lastMessageRef = useRef<GameMessage | null>(null);
  // Display-only preference: the original vanilla implementation always
  // auto-sorted the hand, but that hid the order cards were drawn in - this
  // makes it an opt-in toggle instead. Sorting reorders the rendered cards
  // only; each still calls selectHandCard with its real position in
  // gameData.playerHand, so the underlying game state is untouched.
  const [sortHand, setSortHand] = useState(false);

  useEffect(() => {
    const message = gameData?.message;
    if (!message || message === lastMessageRef.current) return;
    lastMessageRef.current = message;
    // A single game action can report several sub-events at once (e.g. a
    // suit power plus the attack itself) - the hook joins them into one
    // string, so split them back out into their own stacked toasts to match
    // the original's behaviour of firing one Toast per sub-event.
    message.text.split(' · ').forEach((text) => push(text, message.tone));
  }, [gameData?.message, push]);

  if (!gameData) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-xl text-light-text-soft dark:text-dark-text-soft">Loading game...</div>
        <ToastContainer toasts={toasts} onDismiss={dismiss} />
      </div>
    );
  }

  const {
    phase,
    royalCard,
    royalDeck,
    tavernDeck,
    playerHand,
    chosenCards,
    activeDeck,
    discardPile,
    jestersRemaining,
    defenceRemaining,
    gameOver,
    victory,
  } = gameData;

  const activeAreaCards = [...activeDeck, ...chosenCards];
  // Live preview of what clicking Attack right now would deal - the same
  // calculateAttackDamage() that attack() itself calls, so this can't drift
  // from the real damage calc.
  const currentAttackPower = royalCard ? calculateAttackDamage(chosenCards, royalCard.suit) : 0;
  const handOrder = sortHand
    ? playerHand.map((_, index) => index).sort((a, b) => compareHandCards(playerHand[a], playerHand[b]))
    : playerHand.map((_, index) => index);

  return (
    <div className="w-full pt-0 pb-1.5">
      <ToastContainer toasts={toasts} onDismiss={dismiss} />

      {/* Header */}
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-baseline gap-2">
          <h2 className="text-2xl font-bold">Regicide</h2>
          <p className="text-sm text-light-text-soft dark:text-dark-text-soft">Defeat the Royals!</p>
        </div>

        <div className="flex items-center gap-2">
          <RulesIconButton onClick={onShowRules} />
          <StatsIconButton onClick={onShowStats} />
        </div>
      </div>

      {/* The board is a game surface, not text to copy: no text selection, so
          clicking or double-clicking cards and piles doesn't highlight labels
          like "Discard Pile" or "No Cards Played". Screen readers are unaffected. */}
      <div className="max-w-7xl mx-auto select-none">
        {gameOver && (
          <GameOverModal
            victory={victory}
            medal={victoryMedal(jestersRemaining)}
            onRestart={onRestart}
            onShowStats={onShowStats}
          />
        )}

        {/* Royals (deck + current royal) | Tavern (draw pile + discard pile) -
            two combined groups, matching the original's single draw-container
            row where the deck sits next to the current royal, and the discard
            slot sits next to the draw deck. */}
        <div className="mb-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Royals: deck pile + current royal */}
            <div className="text-center">
              <UniversalCard padding="sm" className="h-full dark:!bg-dark-bg-2">
                <h4 className="text-sm font-semibold mb-1 -mt-3 text-light-text-soft dark:text-dark-text-soft">
                  Royals
                </h4>
                <p className="text-xs text-light-text-soft dark:text-dark-text-soft mb-1">
                  {royalCard ? `Immune to: ${SUIT_POWER_LABEL[royalCard.suit]}` : ' '}
                </p>
                <div className="flex items-start justify-center gap-4">
                  <div className="flex flex-col items-center gap-3">
                    <Deck type="royal" count={royalDeck.length} />
                    {royalCard && (
                      <div className="w-28">
                        <div className="flex justify-between text-xs text-light-text-soft dark:text-dark-text-soft mb-0.5">
                          <span>Attack</span>
                          <span>
                            {royalCard.attack} / {royalCard.maxAttack}
                          </span>
                        </div>
                        <div className={BAR_TRACK}>
                          <div
                            className="bg-[var(--warning-text)] dark:bg-[var(--warning-accent)] h-1.5 rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.max(0, Math.min(100, (royalCard.attack / royalCard.maxAttack) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {royalCard ? (
                    <div className="flex flex-col items-center gap-3">
                      <GameCard suit={royalCard.suit} rank={royalCard.rank} />
                      <div className="w-28">
                        <div className="flex justify-between text-xs text-light-text-soft dark:text-dark-text-soft mb-0.5">
                          <span>Health</span>
                          <span>
                            {royalCard.health} / {royalCard.maxHealth}
                          </span>
                        </div>
                        <div className={BAR_TRACK}>
                          <div
                            className="bg-[var(--light-alert)] dark:bg-[var(--dark-alert)] h-1.5 rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(0, (royalCard.health / royalCard.maxHealth) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className={EMPTY_SLOT}>
                      <span className="text-light-text-soft dark:text-dark-text-soft text-sm">No Royal</span>
                    </div>
                  )}
                </div>
              </UniversalCard>
            </div>

            {/* Tavern: draw pile + discard pile */}
            <div className="text-center">
              <UniversalCard padding="sm" className="h-full dark:!bg-dark-bg-2">
                <h4 className="text-sm font-semibold mb-1 -mt-3 text-light-text-soft dark:text-dark-text-soft">
                  Tavern
                </h4>
                <p className="text-xs mb-1" aria-hidden="true">
                  {' '}
                </p>
                <div className="flex items-start justify-center gap-4">
                  <div className="flex flex-col items-center gap-3">
                    <Deck type="tavern" count={tavernDeck.length} />
                    <span className="text-xs text-light-text-soft dark:text-dark-text-soft">Draw pile</span>
                  </div>

                  <div className="flex flex-col items-center gap-3">
                    {discardPile[0] ? (
                      <GameCard suit={discardPile[0].suit} rank={discardPile[0].rank} />
                    ) : (
                      <div className={EMPTY_SLOT}>
                        <span className="text-light-text-soft dark:text-dark-text-soft text-sm">Discard Pile</span>
                      </div>
                    )}
                    <span className="text-xs text-light-text-soft dark:text-dark-text-soft">
                      Discard ({discardPile.length})
                    </span>
                  </div>
                </div>
              </UniversalCard>
            </div>
          </div>
        </div>

        {/* Cards played this fight - its own slim row below the royal row,
            not a heavy padded column alongside it. */}
        <div className="mb-3 text-center">
          <h4
            role={phase === 'defend' && !gameOver ? 'status' : undefined}
            className={`text-sm font-semibold mb-1 ${
              phase === 'defend' && !gameOver
                ? 'text-[var(--warning-text)] dark:text-[var(--warning-dark-text)]'
                : 'text-light-text-soft dark:text-dark-text-soft'
            }`}
          >
            {phase === 'defend' && !gameOver
              ? `Discard cards worth at least ${defenceRemaining} to defend!`
              : chosenCards.length > 0
                ? `Cards in Play · Attack Power: ${currentAttackPower}`
                : 'Cards in Play'}
          </h4>
          {activeAreaCards.length > 0 ? (
            <div className="flex flex-wrap justify-center gap-2">
              {activeAreaCards.map((card, index) => (
                <GameCard
                  key={`${card.suit}-${card.rank}-${index}`}
                  suit={card.suit}
                  rank={card.rank}
                  isSelected={index >= activeDeck.length}
                  className={index < activeDeck.length ? 'opacity-60' : ''}
                />
              ))}
            </div>
          ) : (
            <div className={`${EMPTY_SLOT} mx-auto`}>
              <span className={`${SOFT_TEXT} text-sm`}>No Cards Played</span>
            </div>
          )}
        </div>

        {/* Game Controls */}
        {!gameOver && (
          <GameControls
            phase={phase}
            onAttack={attack}
            canAttack={phase === 'attack' && chosenCards.length > 0}
            onUseJester={useJester}
            jestersRemaining={jestersRemaining}
            onUndo={undo}
            canUndo={canUndo}
          />
        )}

        {/* Player's Hand */}
        <div className="mb-0 mt-3">
          <div className="flex items-center justify-center gap-2 mb-1">
            <h3 className="text-sm font-semibold text-center text-light-text-soft dark:text-dark-text-soft">
              Your Hand
            </h3>
            {/* A toggle: tonal while off, solid (the active state) while on. */}
            <Button
              type="button"
              variant={sortHand ? 'primary' : 'secondary'}
              size="xs"
              onClick={() => setSortHand((prev) => !prev)}
              aria-pressed={sortHand}
              className="!text-xs leading-none"
            >
              Sort by suit
            </Button>
          </div>

          {playerHand.length > 0 ? (
            <div className="flex justify-center gap-2 flex-wrap">
              {handOrder.map((handIndex) => {
                const card = playerHand[handIndex];
                return (
                  <GameCard
                    key={`${card.suit}-${card.rank}-${handIndex}`}
                    suit={card.suit}
                    rank={card.rank}
                    showValue
                    onClick={() => selectHandCard(handIndex)}
                    className="transform hover:scale-105 hover:-translate-y-2 transition-all duration-200"
                  />
                );
              })}
            </div>
          ) : (
            <div className={`${EMPTY_SLOT} mx-auto`}>
              <span className={`${SOFT_TEXT} text-sm text-center`}>No Cards in Hand</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
