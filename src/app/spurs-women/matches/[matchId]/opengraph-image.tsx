import { getMatchById } from '@/lib/data/matches';
import { matchCardData } from '@/lib/og/card-data';
import { CARD_SIZE, MatchCard } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderCard, renderTitleCard } from '@/lib/og/render';

export const alt = 'Tottenham Hotspur Women match: teams, score or kick-off time, competition, date and ground';
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = await getMatchById(matchId);
  if (!match) {
    return renderTitleCard({ eyebrow: 'Tottenham Hotspur Women', title: 'Match not found' });
  }
  return renderCard(<MatchCard card={matchCardData(match)} />);
}
