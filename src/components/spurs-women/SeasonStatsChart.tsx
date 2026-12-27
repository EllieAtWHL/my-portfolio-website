'use client';

import { Card } from '@/components/Card';
import { SeasonStatsData } from '@/lib/data/seasons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface SeasonStatsChartProps {
  stats: SeasonStatsData[];
}

interface SeriesSpec {
  dataKey: keyof SeasonStatsData;
  name: string;
  color: string;
}

function StatsLineChart({
  data,
  series,
  domain,
  unit,
  decimals,
}: {
  data: SeasonStatsData[];
  series: SeriesSpec[];
  domain: [number, number | 'auto'];
  unit: string;
  decimals: number;
}) {
  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-[var(--spurs-chart-grid)]" />
          <XAxis dataKey="seasonName" className="text-sm" tick={{ fill: 'currentColor' }} />
          <YAxis className="text-sm" tick={{ fill: 'currentColor' }} domain={domain} unit={unit} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--spurs-panel)',
              border: '1px solid var(--spurs-line)',
              borderRadius: 'var(--corner-md)',
              color: 'var(--spurs-text)',
            }}
            labelStyle={{ color: 'var(--spurs-text)' }}
            // Each row takes its line's colour (5:1+ on the panel); the season label stays white.
            separator=": "
            // Same order as the lines and legend, not alphabetical.
            itemSorter={(item) => series.findIndex((s) => s.dataKey === item.dataKey)}
            formatter={(value) => (typeof value === 'number' ? `${value.toFixed(decimals)}${unit}` : '-')}
          />
          <Legend itemSorter={null} formatter={(value) => <span className="text-[var(--spurs-text)]">{value}</span>} />
          {series.map((s) => (
            <Line key={s.dataKey} dataKey={s.dataKey} name={s.name} stroke={s.color} strokeWidth={2} dot={{ r: 4 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function SeasonStatsChart({ stats }: SeasonStatsChartProps) {
  // Filter out seasons with no data
  const validStats = stats.filter(
    (stat) => stat.winPercentage > 0 || stat.goalsPerGame > 0 || stat.attendancePercentage > 0
  );

  if (validStats.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card variant="spursAccent" padding="lg" clickable={false}>
        <h2 className="spurs-text font-bold mb-4">Goals per game</h2>
        <StatsLineChart
          data={validStats}
          domain={[0, 'auto']}
          unit=""
          decimals={2}
          series={[
            { dataKey: 'goalsPerGame', name: 'Scored', color: 'var(--spurs-chart-series-1)' },
            { dataKey: 'goalsConcededPerGame', name: 'Conceded', color: 'var(--spurs-chart-series-2)' },
          ]}
        />
      </Card>
      <Card variant="spursAccent" padding="lg" clickable={false}>
        <h2 className="spurs-text font-bold mb-4">Win % and games I attended</h2>
        <StatsLineChart
          data={validStats}
          domain={[0, 100]}
          unit="%"
          decimals={1}
          series={[
            { dataKey: 'winPercentage', name: 'Win rate', color: 'var(--spurs-chart-series-1)' },
            { dataKey: 'attendancePercentage', name: 'Games I attended', color: 'var(--spurs-chart-series-2)' },
          ]}
        />
      </Card>
    </div>
  );
}
