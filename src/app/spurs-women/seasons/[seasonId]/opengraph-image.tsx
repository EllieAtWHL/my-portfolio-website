import { getSeasonDetails } from '@/lib/data';
import { CARD_SIZE } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderTitleCard } from '@/lib/og/render';

export const alt = 'Tottenham Hotspur Women season: its name, with results and statistics';
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ seasonId: string }> }) {
  const { seasonId } = await params;
  const season = await getSeasonDetails(seasonId);
  return renderTitleCard({
    eyebrow: 'Season',
    title: season?.name || 'Season not found',
    subtitle: season ? 'Tottenham Hotspur Women results and statistics' : null,
  });
}
