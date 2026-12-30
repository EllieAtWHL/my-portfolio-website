'use client';

import type { ComponentProps } from 'react';
import { Button } from '@/components/Button';
import type { BeerColour } from '@/lib/microbrew/data';
import type { GameState, PlayerIndex } from '@/lib/microbrew/game';
import { cn } from '@/lib/utils';
import { BeerCard, CustomerCard, RecipeBack, RecipeCard, ReputationCardFace } from './cards';
import { Copper } from './Copper';
import { activeTintClassName, cardGridClassName, mutedClassName, panelClassName } from './ui';

// One player's brewery: their cash and brewers, their public recipe backs,
// their secret cards (hidden until they ask), Copper, bottles and loyal
// customers.

export type CopperInteraction = Pick<
  ComponentProps<typeof Copper>,
  'onSlotClick' | 'isSlotEnabled' | 'selectedSlot' | 'targetSlots' | 'onEscape'
>;

/** Pass-and-play: the deciding player's secret cards stay face down until they ask to see them. */
export interface SecretCardsControl {
  shown: boolean;
  onToggle: () => void;
}

interface PlayerPanelProps {
  game: GameState;
  index: PlayerIndex;
  recipeBacks: BeerColour[];
  /** Makes this player's Copper the interactive board. */
  interaction?: CopperInteraction;
  /** Only for the player who has to act now: lets them look at their own hand and secret reputation cards. */
  secrets?: SecretCardsControl;
  /** Narrow screens, while this player works their Copper: it comes straight after their name. */
  copperFirst?: boolean;
}

export function PlayerPanel({ game, index, recipeBacks, interaction, secrets, copperFirst = false }: PlayerPanelProps) {
  const player = game.players[index];
  const turn = game.phase === 'playing' && game.currentPlayer === index;
  const copper = (
    <div className={cn('py-2 rounded-[var(--corner-md)]', interaction && activeTintClassName)}>
      <Copper copper={player.copper} label={`${player.name}'s Copper`} {...interaction} />
    </div>
  );
  return (
    <section aria-label={`${player.name}'s brewery`} className={cn(panelClassName, 'space-y-3')}>
      <h3 className="text-lg font-semibold">
        {player.name}
        {turn && <span className={cn(mutedClassName, 'ml-2 font-normal')}>(turn)</span>}
      </h3>
      {copperFirst && copper}
      <p className="text-sm">
        Cash ${player.cash} · {player.readyBrewers} of {player.brewers} brewers ready
      </p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        Recipe backs:
        {recipeBacks.length === 0 ? (
          <span className={mutedClassName}>none</span>
        ) : (
          recipeBacks.map((colour, i) => <RecipeBack key={i} colour={colour} />)
        )}
      </div>
      {secrets && (
        <div className="space-y-2">
          <Button variant="secondary" size="sm" aria-expanded={secrets.shown} onClick={secrets.onToggle}>
            {secrets.shown ? 'Hide my cards' : 'Show my cards'}
          </Button>
          {secrets.shown && (
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Your recipes</h4>
              {player.recipeHand.length === 0 && <p className={mutedClassName}>None in your hand.</p>}
              <div className={cardGridClassName}>
                {player.recipeHand.map((recipe) => (
                  <RecipeCard key={recipe.id} recipe={recipe} />
                ))}
              </div>
              <h4 className="text-sm font-medium">Your secret reputation cards</h4>
              <ul className={cardGridClassName}>
                {player.reputation.map((card) => (
                  <li key={card.id}>
                    <ReputationCardFace card={card} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {!copperFirst && copper}
      {player.beers.length > 0 && (
        <div>
          <h4 className="text-sm font-medium mb-2">Bottles</h4>
          <div className="space-y-2">
            {player.beers.map((beer) => (
              <BeerCard key={beer.recipe.id} beer={beer} />
            ))}
          </div>
        </div>
      )}
      <div>
        <h4 className="text-sm font-medium mb-2">Loyal customers ({player.loyalCustomers.length})</h4>
        <div className={cardGridClassName}>
          {player.loyalCustomers.map((customer) => (
            <CustomerCard key={customer.id} customer={customer} faceDown={game.board.faceDown.includes(customer.id)} />
          ))}
        </div>
      </div>
    </section>
  );
}
