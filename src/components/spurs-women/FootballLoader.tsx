import { useId } from 'react';

interface FootballLoaderProps {
  // e.g. "players" -> "Loading players..."
  label: string;
}

type Point = [number, number];

const BALL_RADIUS = 46;
const CENTRE_PENTAGON_RADIUS = 14;
const OUTER_PENTAGON_DISTANCE = 42;
const OUTER_PENTAGON_RADIUS = 13;

function pentagonPoints(cx: number, cy: number, radius: number, rotationDeg: number): Point[] {
  return Array.from({ length: 5 }, (_, i) => {
    const angle = ((rotationDeg + i * 72) * Math.PI) / 180;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  });
}

const toPoints = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

// A generic black-and-white panel ball (an original drawing, not club
// branding): one pentagon facing the viewer, five more around the rim, and
// the seams between them. Built once at module load - it never changes.
const centrePentagon = pentagonPoints(0, 0, CENTRE_PENTAGON_RADIUS, -90);
const outerPentagons = centrePentagon.map((_, i) => {
  const angle = ((-90 + i * 72) * Math.PI) / 180;
  const cx = OUTER_PENTAGON_DISTANCE * Math.cos(angle);
  const cy = OUTER_PENTAGON_DISTANCE * Math.sin(angle);
  // Rotated so one vertex points back at the centre pentagon.
  return pentagonPoints(cx, cy, OUTER_PENTAGON_RADIUS, 90 + i * 72);
});
const seams: [Point, Point][] = [
  // Centre pentagon vertex -> the inward vertex of the rim pentagon behind it.
  ...centrePentagon.map((vertex, i): [Point, Point] => [vertex, outerPentagons[i][0]]),
  // Neighbouring rim pentagons' facing vertices, closing each hexagon panel.
  ...outerPentagons.map((pentagon, i): [Point, Point] => [pentagon[4], outerPentagons[(i + 1) % 5][1]]),
];

/**
 * Page-level loading state for the Spurs Women section (WEB-346): a football
 * bouncing across a short track, above the "Loading {label}..." text that
 * screen readers announce. The animation is decorative (aria-hidden), pure CSS
 * keyframes in spurs-theme.css, and holds still under prefers-reduced-motion.
 */
export default function FootballLoader({ label }: FootballLoaderProps) {
  const clipId = useId();
  return (
    <div className="football-loader" role="status" aria-live="polite">
      <div className="football-loader__track" aria-hidden="true" data-testid="football-loader-animation">
        <div className="football-loader__mover">
          <div className="football-loader__shadow" />
          <div className="football-loader__bouncer">
            <svg className="football-loader__ball" viewBox="-50 -50 100 100" focusable="false">
              <defs>
                <clipPath id={clipId}>
                  <circle r={BALL_RADIUS} />
                </clipPath>
              </defs>
              <circle className="football-loader__ball-body" r={BALL_RADIUS} />
              <g clipPath={`url(#${clipId})`}>
                <polygon className="football-loader__ball-panel" points={toPoints(centrePentagon)} />
                {outerPentagons.map((pentagon, i) => (
                  <polygon key={i} className="football-loader__ball-panel" points={toPoints(pentagon)} />
                ))}
                {seams.map(([[x1, y1], [x2, y2]], i) => (
                  <line key={i} className="football-loader__ball-seam" x1={x1} y1={y1} x2={x2} y2={y2} />
                ))}
              </g>
              <circle className="football-loader__ball-outline" r={BALL_RADIUS} />
            </svg>
          </div>
        </div>
      </div>
      <p className="spurs-text text-lg text-center">Loading {label}...</p>
    </div>
  );
}
