import { getMatchesBySeason, getSeasonDetails } from '@/lib/data';
import { seasonRecord } from '@/lib/og/card-data';
import { CARD_SIZE } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderTitleCard } from '@/lib/og/render';

export const alt = 'A Tottenham Hotspur Women season: its name and played, won, drawn and lost record';
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ seasonId: string }> }) {
  const { seasonId } = await params;
  const season = await getSeasonDetails(seasonId);
  if (!season) {
    return renderTitleCard({ eyebrow: 'Season', title: 'Season not found' });
  }
  // The record is extra: a failed read leaves it off rather than failing the card.
  const matches = await getMatchesBySeason(season.id).catch(() => []);
  return renderTitleCard({
    eyebrow: 'Season',
    title: season.name,
    subtitle: 'Tottenham Hotspur Women results and statistics',
    record: seasonRecord(matches),
  });
}
