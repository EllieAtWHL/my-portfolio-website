import { getMatchesForTeam, getTeamById } from '@/lib/data/teams';
import { teamCardData } from '@/lib/og/card-data';
import { CARD_SIZE, TeamCard } from '@/lib/og/cards';
import { CARD_CONTENT_TYPE, renderCard, renderTitleCard } from '@/lib/og/render';

export const alt = 'A team Tottenham Hotspur Women have played: its kit shirt, name and record against Tottenham';
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const team = await getTeamById(teamId);
  if (!team) {
    return renderTitleCard({ eyebrow: 'Team', title: 'Team not found' });
  }
  // The record is extra: a failed read leaves it off rather than failing the card.
  const matches = await getMatchesForTeam(String(team.id)).catch(() => []);
  return renderCard(<TeamCard card={teamCardData(team, matches)} />);
}
