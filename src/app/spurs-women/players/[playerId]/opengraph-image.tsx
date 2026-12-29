import { getPlayerById } from '@/lib/data/players';
import { playerCardData } from '@/lib/og/card-data';
import { CARD_SIZE, PlayerCard } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderCard, renderTitleCard } from '@/lib/og/render';

export const alt = 'Tottenham Hotspur Women player profile: squad number, name and position';
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ playerId: string }> }) {
  const { playerId } = await params;
  const player = await getPlayerById(playerId);
  if (!player) {
    return renderTitleCard({ eyebrow: 'Tottenham Hotspur Women', title: 'Player not found' });
  }
  return renderCard(<PlayerCard card={playerCardData(player)} />);
}
