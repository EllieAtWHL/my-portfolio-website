import { Metadata } from 'next';
import { Suspense } from 'react';
import { getTeamsWithMatchCounts, TeamWithMatchCount } from '@/lib/data';
import { generatePageMetadata } from '@/lib/metadata';
import TeamsList from './TeamsList';
import TeamsListView from './TeamsListView';

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata(
    'Teams - Tottenham Hotspur Women',
    "Browse the teams that have played Tottenham Hotspur Women, and the other clubs in Spurs players' careers",
    '/spurs-women/teams'
  );
}

export default async function TeamsPage() {
  let teams: TeamWithMatchCount[] = [];

  try {
    teams = await getTeamsWithMatchCounts();
  } catch (error) {
    console.error('Error fetching teams:', error);
  }

  teams = [...teams].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main id="main-content" className="container mx-auto px-4 py-8 pb-footer-clearance">
      <h1 className="spurs-text font-bold mb-8 text-center">Teams</h1>

      {/* TeamsList reads ?show=all with useSearchParams, so it renders on the
          client; the prerendered HTML is this fallback, the default list. */}
      <Suspense fallback={<TeamsListView teams={teams} showAll={false} />}>
        <TeamsList teams={teams} />
      </Suspense>
    </main>
  );
}
