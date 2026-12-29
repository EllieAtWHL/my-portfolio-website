import { getStadiumBySlug } from '@/lib/data/stadiums';
import { CARD_SIZE } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderTitleCard } from '@/lib/og/render';

export const alt = 'A ground Tottenham Hotspur Women have played at: its name and location';
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ stadiumSlug: string }> }) {
  const { stadiumSlug } = await params;
  const stadium = await getStadiumBySlug(stadiumSlug);
  const location = [stadium?.city, stadium?.country].filter(Boolean).join(', ');
  return renderTitleCard({
    eyebrow: 'Ground',
    title: stadium?.name || 'Stadium not found',
    subtitle: location || null,
  });
}
