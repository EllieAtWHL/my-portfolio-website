import { Card } from '@/components/Card';
import { matchBarColors, type TeamColors } from '@/lib/utils/team-colors';

interface MatchStatsProps {
  possession?: {
    home: number;
    away: number;
  };
  shots?: {
    home: {
      total: number;
      onTarget: number;
    };
    away: {
      total: number;
      onTarget: number;
    };
  };
  corners?: {
    home: number;
    away: number;
  };
  homeTeam?: string;
  awayTeam?: string;
  homeTeamColors?: TeamColors | null;
  awayTeamColors?: TeamColors | null;
}

const StatCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Card variant="spursAccent" padding="md" hover={false} className="h-full">
    <h3 className="font-semibold mb-3 text-center">{title}</h3>
    {children}
  </Card>
);

export default function MatchStats({ possession, shots, corners, homeTeamColors, awayTeamColors }: MatchStatsProps) {
  // If no stats data, don't render
  if (!possession && !shots && !corners) {
    return null;
  }

  // Clashing colours (e.g. both teams in white) would make the two bars look
  // the same, so the away team changes colour (WEB-69).
  const barColors = matchBarColors(homeTeamColors, awayTeamColors);

  return (
    <div className="mb-6">
      <h2 className="font-bold media-title mb-4">Match Statistics</h2>

      {/* Mobile: Single column, Tablet+: Responsive grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Possession */}
        {possession && (
          <StatCard title="Possession">
            <div className="text-center">
              <div className="flex justify-around items-center mb-2">
                <span className="text-2xl font-bold">{possession.home}%</span>
                <span className="text-[var(--spurs-text-subtle)]">vs</span>
                <span className="text-2xl font-bold">{possession.away}%</span>
              </div>
              <div className="flex gap-1">
                <div
                  className="rounded-full h-3 transition-colors"
                  style={{
                    width: `${possession.home}%`,
                    backgroundColor: barColors.home,
                  }}
                />
                <div
                  className="rounded-full h-3 transition-colors"
                  style={{
                    width: `${possession.away}%`,
                    backgroundColor: barColors.away,
                  }}
                />
              </div>
            </div>
          </StatCard>
        )}

        {/* Shots */}
        {shots && (
          <StatCard title="Shots">
            <div className="text-center">
              <div className="flex justify-around items-center mb-2">
                <span className="text-2xl font-bold">{shots.home.total}</span>
                <span className="text-[var(--spurs-text-subtle)]">vs</span>
                <span className="text-2xl font-bold">{shots.away.total}</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm">{shots.home.onTarget}</span>
                <span className="text-xs text-[var(--spurs-text-muted)]">On Target</span>
                <span className="text-sm">{shots.away.onTarget}</span>
              </div>
              <div className="flex gap-1">
                <div
                  className="rounded-full h-3 transition-colors"
                  style={{
                    width: `${(shots.home.onTarget / Math.max(shots.home.onTarget, shots.away.onTarget)) * 100}%`,
                    backgroundColor: barColors.home,
                  }}
                />
                <div
                  className="rounded-full h-3 transition-colors"
                  style={{
                    width: `${(shots.away.onTarget / Math.max(shots.home.onTarget, shots.away.onTarget)) * 100}%`,
                    backgroundColor: barColors.away,
                  }}
                />
              </div>
            </div>
          </StatCard>
        )}

        {/* Corners */}
        {corners && (
          <StatCard title="Corners">
            <div className="text-center">
              <div className="flex justify-around items-center mb-2">
                <span className="text-2xl font-bold">{corners.home}</span>
                <span className="text-[var(--spurs-text-subtle)]">vs</span>
                <span className="text-2xl font-bold">{corners.away}</span>
              </div>
              <div className="flex gap-1">
                <div
                  className="rounded-full h-3 transition-colors"
                  style={{
                    width: `${(corners.home / Math.max(corners.home, corners.away)) * 100}%`,
                    backgroundColor: barColors.home,
                  }}
                />
                <div
                  className="rounded-full h-3 transition-colors"
                  style={{
                    width: `${(corners.away / Math.max(corners.home, corners.away)) * 100}%`,
                    backgroundColor: barColors.away,
                  }}
                />
              </div>
            </div>
          </StatCard>
        )}
      </div>
    </div>
  );
}
