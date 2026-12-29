import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPlayerById, getPlayerMatchHistory } from '@/lib/data/players';
import { getSeasons } from '@/lib/data/seasons';
import PlayerClient from './PlayerClient';
import { generatePageMetadata } from '@/lib/metadata';
import { playerCardData, playerDescription } from '@/lib/og/card-data';

interface PageProps {
  params: Promise<{
    playerId: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { playerId } = await params;
  const player = await getPlayerById(playerId);

  if (!player) {
    return generatePageMetadata(
      'Player Not Found - Tottenham Hotspur Women',
      'The requested player could not be found',
      null
    );
  }

  const card = playerCardData(player);

  return generatePageMetadata(
    `${card.name} - Tottenham Hotspur Women`,
    playerDescription(card),
    `/spurs-women/players/${player.id}`
  );
}

export default async function PlayerPage({ params }: PageProps) {
  const { playerId } = await params;
  const player = await getPlayerById(playerId);

  if (!player) {
    notFound();
  }

  const [matchHistory, seasons] = await Promise.all([getPlayerMatchHistory(playerId), getSeasons()]);

  return <PlayerClient player={player} matchHistory={matchHistory} seasons={seasons} />;
}
