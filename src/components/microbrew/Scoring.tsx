'use client';

import { Button } from '@/components/Button';
import type { MicrobrewActions } from '@/hooks/useMicrobrewGame';
import type { ReputationCard } from '@/lib/microbrew/data';
import type { GameState, PlayerIndex } from '@/lib/microbrew/game';
import { reputationCount, soleLeader } from '@/lib/microbrew/scoring';
import { reputationLabel, ReputationCardFace } from './cards';
import { FocusCatcher } from './focus';
import { mutedClassName } from './ui';

// The end of the game: each player reveals one secret reputation card, then
// the final scores.

/** What a reputation card counts, in words. */
function reputationRule(card: ReputationCard): string {
  return card.type === 'regional'
    ? `Loyal customers from ${card.countries.join(', ')}`
    : `Recipes you hold (hand and bottles) with the ${card.flavour} flavour`;
}

interface RevealReputationStepProps {
  game: GameState;
  actions: MicrobrewActions;
  /** The secret cards wait for "Show my cards", like a hand. */
  cardsShown: boolean;
  onShowCards: () => void;
}

export function RevealReputationStep({ game, actions, cardsShown, onShowCards }: RevealReputationStepProps) {
  const index = game.currentPlayer;
  const player = game.players[index];
  if (!cardsShown) {
    return (
      <div className="space-y-3">
        <p>
          {player.name}, reveal one of your 2 secret reputation cards. Only the one you reveal can score. Everyone else,
          look away.
        </p>
        <Button variant="primary" onClick={onShowCards}>
          Show my cards
        </Button>
      </div>
    );
  }
  return (
    <FocusCatcher className="space-y-3">
      <p>
        {player.name}, choose the card to reveal. It adds one loyal customer if you, and only you, have the most for it.
        Your other card is discarded.
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 list-none">
        {player.reputation.map((card) => {
          const scores = soleLeader(game.players, card) === index;
          return (
            <li key={card.id} className="space-y-2">
              <ReputationCardFace card={card} />
              <p className={mutedClassName}>
                {reputationRule(card)}: you have {reputationCount(player, card)}.{' '}
                {scores ? 'You lead alone, so it would score.' : "You don't lead alone, so it wouldn't score."}
              </p>
              <Button
                variant={scores ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => actions.revealReputation(card.id)}
              >
                Reveal {reputationLabel(card)}
              </Button>
            </li>
          );
        })}
      </ul>
    </FocusCatcher>
  );
}

const bonus = (points: number) => (points > 0 ? `+${points}` : '0');

export function FinalScores({ game }: { game: GameState }) {
  const result = game.result;
  if (!result) return null;
  const names = game.players.map((p) => p.name);
  const shared = game.board.publicReputation;
  const headline =
    result.winner === null
      ? "It's a draw: the same loyal customers and the same cash. Beer itself is the winner."
      : `${names[result.winner]} wins${result.decidedBy === 'cash' ? ' on cash, after a tie on loyal customers' : ''}!`;
  const players: PlayerIndex[] = [0, 1];

  return (
    <div className="space-y-3">
      <p className="text-lg font-semibold">{headline}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <caption className={`${mutedClassName} text-left mb-2`}>
            A reputation card adds one loyal customer to the player who alone has the most for it. The count is in
            brackets.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="py-1 pr-4">
                <span className="sr-only">Score</span>
              </th>
              {players.map((i) => (
                <th key={i} scope="col" className="py-1 pr-4">
                  {names[i]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="py-1 pr-4 font-medium">
                Loyal customers
              </th>
              {players.map((i) => (
                <td key={i} className="py-1 pr-4">
                  {result.scores[i].loyal}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="py-1 pr-4 font-medium">
                Shared card ({reputationLabel(shared)})
              </th>
              {players.map((i) => (
                <td key={i} className="py-1 pr-4">
                  {bonus(result.scores[i].publicBonus)} ({reputationCount(game.players[i], shared)})
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="py-1 pr-4 font-medium">
                Revealed secret card
              </th>
              {players.map((i) => {
                const card = result.scores[i].secretCard;
                return (
                  <td key={i} className="py-1 pr-4">
                    {reputationLabel(card)}: {bonus(result.scores[i].secretBonus)} (
                    {reputationCount(game.players[i], card)})
                  </td>
                );
              })}
            </tr>
            <tr>
              <th scope="row" className="py-1 pr-4 font-semibold">
                Total
              </th>
              {players.map((i) => (
                <td key={i} className="py-1 pr-4 font-semibold">
                  {result.scores[i].total}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="py-1 pr-4 font-medium">
                Cash (the tiebreak)
              </th>
              {players.map((i) => (
                <td key={i} className="py-1 pr-4">
                  ${result.scores[i].cash}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
