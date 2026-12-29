import { getTeamById } from '@/lib/data/teams';
import { CARD_SIZE } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderTitleCard } from '@/lib/og/render';

export const alt = 'A team Tottenham Hotspur Women have played or shared players with: its name';
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const team = await getTeamById(teamId);
  return renderTitleCard({
    eyebrow: 'Team',
    title: team?.name || 'Team not found',
    subtitle: team ? 'Matches and players' : null,
  });
}
