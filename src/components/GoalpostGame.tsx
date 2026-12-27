'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import {
  BALL_RADIUS,
  BALL_RADIUS_AT_GOAL,
  BALLS_PER_GAME,
  BULLSEYE_POINTS,
  CROSSBAR_Y,
  GOAL_HEIGHT,
  GOAL_LINE_Y,
  LEFT_POST,
  MAX_DRAG,
  OUTCOME_MESSAGES,
  RIGHT_POST,
  SHOT_DURATION_MS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TARGET_RADIUS,
  WOODWORK_WIDTH,
  ballFrameAt,
  kickFromDrag,
  radiusAt,
  randomBallPosition,
  randomTarget,
  resolveShot,
  type BallFrame,
  type Point,
  type Shot,
  type ShotOutcome,
} from '@/lib/goalpost-game';

// The football game on both 404 pages (WEB-101). Its colours come only from
// CSS variables in not-found.css, so the main site and Spurs Women share one
// game in their own palettes (decision 0022).
export const HIGH_SCORE_KEY = 'footballHighScore';

const FIRST_BALL: Point = { x: 50, y: 68 };
const FIRST_TARGET: Point = { x: 50, y: 20 };
const KEYBOARD_AIM: Point = { x: 0, y: -19 };
// How long the ball takes to reappear when reduced motion skips the flight.
const REDUCED_MOTION_PAUSE_MS = 600;

const limitLength = (v: Point, max: number): Point => {
  const length = Math.hypot(v.x, v.y);
  return length > max ? { x: (v.x / length) * max, y: (v.y / length) * max } : v;
};

type Polygon = Point[];
const toPoints = (polygon: Polygon) => polygon.map((p) => `${p.x},${p.y}`).join(' ');

// A regular pentagon around (cx, cy), with a corner pointing at `angle` degrees.
const pentagon = (cx: number, cy: number, radius: number, angle: number): Polygon =>
  Array.from({ length: 5 }, (_, i) => {
    const a = ((angle + i * 72) * Math.PI) / 180;
    return { x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius };
  });

// A classic black-and-white ball, seen with one panel facing us: a centre
// pentagon, five more around the edge (clipped to the ball) and the seams of
// the hexagons between them. Drawn once at BALL_RADIUS and scaled.
const PANEL_RADIUS = BALL_RADIUS * 0.34;
const CENTRE_PANEL = pentagon(0, 0, PANEL_RADIUS, -90);
const EDGE_PANELS = CENTRE_PANEL.map((_, i) => {
  const angle = -90 + i * 72;
  const a = (angle * Math.PI) / 180;
  // Pointing back at the centre panel's corner, as on a real ball.
  return pentagon(Math.cos(a) * BALL_RADIUS * 0.98, Math.sin(a) * BALL_RADIUS * 0.98, PANEL_RADIUS, angle + 180);
});
const nearestCorner = (polygon: Polygon, to: Point) =>
  polygon.reduce((best, p) =>
    Math.hypot(p.x - to.x, p.y - to.y) < Math.hypot(best.x - to.x, best.y - to.y) ? p : best
  );
const BALL_SEAMS: [Point, Point][] = EDGE_PANELS.flatMap((panel, i) => {
  const next = EDGE_PANELS[(i + 1) % EDGE_PANELS.length];
  const centreCorner = CENTRE_PANEL[i];
  return [
    [centreCorner, nearestCorner(panel, centreCorner)],
    [nearestCorner(panel, next[0]), nearestCorner(next, panel[0])],
  ] as [Point, Point][];
});

function Football({ x, y, r, opacity, groundY, clipId }: BallFrame & { clipId: string }) {
  const scale = r / BALL_RADIUS;
  // The shadow fades and shrinks as the ball rises above it.
  const height = Math.max(0, groundY - y);
  const shadowStrength = Math.max(0.25, 1 - height / 25);
  return (
    <g opacity={opacity}>
      <ellipse
        className="goalpost-game__ball-shadow"
        cx={x + r * 0.15}
        cy={groundY + r * 0.85}
        rx={r * 0.95 * shadowStrength}
        ry={r * 0.32 * shadowStrength}
        opacity={shadowStrength}
      />
      <g className="goalpost-game__ball" transform={`translate(${x} ${y}) scale(${scale})`} data-testid="goalpost-ball">
        <clipPath id={clipId}>
          <circle r={BALL_RADIUS} />
        </clipPath>
        <circle r={BALL_RADIUS} className="goalpost-game__ball-shade" />
        <g clipPath={`url(#${clipId})`}>
          {/* The lit side, leaving a crescent of shade at the lower right. */}
          <circle
            cx={-BALL_RADIUS * 0.14}
            cy={-BALL_RADIUS * 0.14}
            r={BALL_RADIUS * 0.94}
            className="goalpost-game__ball-face"
          />
          {BALL_SEAMS.map(([a, b], i) => (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="goalpost-game__ball-seam" />
          ))}
          {EDGE_PANELS.map((panel, i) => (
            <polygon key={i} points={toPoints(panel)} className="goalpost-game__ball-panel" />
          ))}
          <polygon points={toPoints(CENTRE_PANEL)} className="goalpost-game__ball-panel" />
          <ellipse
            cx={-BALL_RADIUS * 0.45}
            cy={-BALL_RADIUS * 0.5}
            rx={BALL_RADIUS * 0.28}
            ry={BALL_RADIUS * 0.16}
            transform={`rotate(-35 ${-BALL_RADIUS * 0.45} ${-BALL_RADIUS * 0.5})`}
            className="goalpost-game__ball-highlight"
          />
        </g>
        <circle r={BALL_RADIUS} className="goalpost-game__ball-outline" />
      </g>
    </g>
  );
}

// The goal, seen from the front and slightly above: the frame we shoot at,
// with the net running back from it to a lower, narrower back frame. Only the
// front frame (LEFT_POST, RIGHT_POST, CROSSBAR_Y, GOAL_LINE_Y) counts for scoring.
const BACK_INSET = 4.5;
const BACK_TOP = CROSSBAR_Y + 2.5;
const BACK_FOOT = GOAL_LINE_Y - 6;
const BACK_LEFT = LEFT_POST + BACK_INSET;
const BACK_RIGHT = RIGHT_POST - BACK_INSET;

function Goal({ netId }: { netId: string }) {
  const net = `url(#${netId})`;
  const panel = (points: Polygon, className: string) => (
    <>
      <polygon points={toPoints(points)} className={className} />
      <polygon points={toPoints(points)} fill={net} />
    </>
  );
  return (
    <g className="goalpost-game__goal">
      <defs>
        {/* A diamond mesh, like a real goal net. */}
        <pattern id={netId} width="2" height="2" patternUnits="userSpaceOnUse">
          <path d="M 0 0 L 2 2 M 2 0 L 0 2" className="goalpost-game__net-line" />
        </pattern>
      </defs>
      <polygon
        points={toPoints([
          { x: LEFT_POST, y: GOAL_LINE_Y },
          { x: RIGHT_POST, y: GOAL_LINE_Y },
          { x: BACK_RIGHT, y: BACK_FOOT },
          { x: BACK_LEFT, y: BACK_FOOT },
        ])}
        className="goalpost-game__goal-floor"
      />
      {panel(
        [
          { x: BACK_LEFT, y: BACK_TOP },
          { x: BACK_RIGHT, y: BACK_TOP },
          { x: BACK_RIGHT, y: BACK_FOOT },
          { x: BACK_LEFT, y: BACK_FOOT },
        ],
        'goalpost-game__net-back'
      )}
      {panel(
        [
          { x: LEFT_POST, y: CROSSBAR_Y },
          { x: BACK_LEFT, y: BACK_TOP },
          { x: BACK_LEFT, y: BACK_FOOT },
          { x: LEFT_POST, y: GOAL_LINE_Y },
        ],
        'goalpost-game__net-side'
      )}
      {panel(
        [
          { x: RIGHT_POST, y: CROSSBAR_Y },
          { x: BACK_RIGHT, y: BACK_TOP },
          { x: BACK_RIGHT, y: BACK_FOOT },
          { x: RIGHT_POST, y: GOAL_LINE_Y },
        ],
        'goalpost-game__net-side'
      )}
      {panel(
        [
          { x: LEFT_POST, y: CROSSBAR_Y },
          { x: RIGHT_POST, y: CROSSBAR_Y },
          { x: BACK_RIGHT, y: BACK_TOP },
          { x: BACK_LEFT, y: BACK_TOP },
        ],
        'goalpost-game__net-roof'
      )}
      {/* The back frame and the stanchions holding the net out. */}
      <path
        className="goalpost-game__stanchions"
        d={`M ${BACK_LEFT} ${BACK_FOOT} V ${BACK_TOP} H ${BACK_RIGHT} V ${BACK_FOOT}
            M ${LEFT_POST} ${CROSSBAR_Y} L ${BACK_LEFT} ${BACK_TOP}
            M ${RIGHT_POST} ${CROSSBAR_Y} L ${BACK_RIGHT} ${BACK_TOP}`}
      />
    </g>
  );
}

// The front frame, drawn over the ball once it's in the net.
function Woodwork() {
  const w = WOODWORK_WIDTH;
  const shade = w * 0.35;
  return (
    <g className="goalpost-game__woodwork">
      <rect x={LEFT_POST - w / 2} y={CROSSBAR_Y - w / 2} width={w} height={GOAL_HEIGHT + w / 2} rx={w / 2} />
      <rect x={RIGHT_POST - w / 2} y={CROSSBAR_Y - w / 2} width={w} height={GOAL_HEIGHT + w / 2} rx={w / 2} />
      <rect x={LEFT_POST - w / 2} y={CROSSBAR_Y - w / 2} width={RIGHT_POST - LEFT_POST + w} height={w} rx={w / 2} />
      {/* A shaded edge on each piece, so the frame reads as round tubes. */}
      <g className="goalpost-game__woodwork-shade">
        <rect x={LEFT_POST + w / 2 - shade} y={CROSSBAR_Y + w / 2} width={shade} height={GOAL_HEIGHT - w / 2} />
        <rect x={RIGHT_POST + w / 2 - shade} y={CROSSBAR_Y + w / 2} width={shade} height={GOAL_HEIGHT - w / 2} />
        <rect x={LEFT_POST + w / 2} y={CROSSBAR_Y + w / 2 - shade} width={RIGHT_POST - LEFT_POST - w} height={shade} />
      </g>
    </g>
  );
}

export function GoalpostGame() {
  const [ball, setBall] = useState<Point>(FIRST_BALL);
  const [target, setTarget] = useState<Point>(FIRST_TARGET);
  const [score, setScore] = useState(0);
  const [ballsLeft, setBallsLeft] = useState(BALLS_PER_GAME);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [aim, setAim] = useState<Point | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const [frame, setFrame] = useState<BallFrame | null>(null);
  const [result, setResult] = useState<{ outcome: ShotOutcome; count: number } | null>(null);

  const pitchRef = useRef<SVGSVGElement>(null);
  const playAgainRef = useRef<HTMLButtonElement>(null);
  const ballHandleRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number; unitsPerPx: number } | null>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const netId = useId();
  const ballClipId = useId();
  const hintId = useId();
  const gameOver = ballsLeft === 0;

  // localStorage only exists after hydration, so this has to be an effect.
  useEffect(() => {
    const saved = Number.parseInt(localStorage.getItem(HIGH_SCORE_KEY) ?? '', 10);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Number.isFinite(saved)) setBest(saved);
  }, []);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      clearTimeout(timeoutRef.current);
    },
    []
  );

  // The ball handle disappears at full time, so keyboard focus moves to Play again.
  useEffect(() => {
    if (gameOver) playAgainRef.current?.focus();
  }, [gameOver]);

  const finishShot = (finished: Shot) => {
    const total = score + finished.points;
    const remaining = ballsLeft - 1;
    setScore(total);
    setBallsLeft(remaining);
    setResult((previous) => ({ outcome: finished.outcome, count: (previous?.count ?? 0) + 1 }));
    if (remaining === 0 && total > best) {
      setBest(total);
      setNewBest(true);
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(total));
      } catch {
        // Storage can be unavailable (private browsing); the game still works.
      }
    }
    setShot(null);
    setFrame(null);
    setBall(randomBallPosition());
    setTarget(randomTarget());
  };

  const shoot = (kick: Point) => {
    setAim(null);
    const next = resolveShot(ball, kick, target);
    if (!next) return;
    setShot(next);
    setResult(null);

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setFrame(ballFrameAt(next, SHOT_DURATION_MS));
      timeoutRef.current = setTimeout(() => finishShot(next), REDUCED_MOTION_PAUSE_MS);
      return;
    }

    const startedAt = performance.now();
    const step = (now: number) => {
      const elapsed = now - startedAt;
      if (elapsed >= SHOT_DURATION_MS) {
        finishShot(next);
        return;
      }
      setFrame(ballFrameAt(next, elapsed));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shot || gameOver || !pitchRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      unitsPerPx: STAGE_WIDTH / pitchRef.current.getBoundingClientRect().width,
    };
    setAim({ x: 0, y: 0 });
  };

  // The kick the drag so far would make: the opposite way to the drag.
  const kickFrom = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return null;
    return kickFromDrag({ x: (e.clientX - drag.x) * drag.unitsPerPx, y: (e.clientY - drag.y) * drag.unitsPerPx });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const kick = kickFrom(e);
    if (kick) setAim(kick);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const kick = kickFrom(e);
    dragRef.current = null;
    if (kick) shoot(kick);
  };

  const handlePointerCancel = () => {
    dragRef.current = null;
    setAim(null);
  };

  // Arrow keys aim (left/right) and set the power (up/down); Space or Enter shoots.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (shot || gameOver) return;
    const current = aim && Math.hypot(aim.x, aim.y) > 0 ? aim : KEYBOARD_AIM;
    const power = Math.hypot(current.x, current.y);
    const nudgePower = (by: number) => {
      const next = Math.min(MAX_DRAG, Math.max(4, power + by));
      return { x: (current.x / power) * next, y: (current.y / power) * next };
    };
    const moves: Record<string, () => Point> = {
      ArrowLeft: () => ({ x: current.x - 1.5, y: current.y }),
      ArrowRight: () => ({ x: current.x + 1.5, y: current.y }),
      ArrowUp: () => nudgePower(2),
      ArrowDown: () => nudgePower(-2),
    };
    if (moves[e.key]) {
      e.preventDefault();
      setAim(moves[e.key]());
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      shoot(current);
    } else if (e.key === 'Escape') {
      setAim(null);
    }
  };

  const playAgain = () => {
    setScore(0);
    setBallsLeft(BALLS_PER_GAME);
    setNewBest(false);
    setResult(null);
    setBall(randomBallPosition());
    setTarget(randomTarget());
    // Give the new ball focus, as Play again goes away.
    requestAnimationFrame(() => ballHandleRef.current?.focus());
  };

  const aimLine = aim && limitLength(aim, MAX_DRAG);
  // While aiming, the ball is drawn back a little towards the pull.
  const pullBack = aimLine ? limitLength(aimLine, 4 / 0.15) : { x: 0, y: 0 };
  const shownBall = frame ?? {
    x: ball.x - pullBack.x * 0.15,
    y: ball.y - pullBack.y * 0.15,
    r: radiusAt(ball.y),
    opacity: 1,
    groundY: ball.y - pullBack.y * 0.15,
  };
  // Once a goal has crossed the line, the ball is behind the woodwork.
  const inNet =
    !!frame && !!shot && (shot.outcome === 'goal' || shot.outcome === 'bullseye') && frame.r <= BALL_RADIUS_AT_GOAL;

  return (
    <div className="goalpost-game">
      <div className="goalpost-game__stage">
        <svg
          ref={pitchRef}
          className="goalpost-game__pitch"
          viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
          aria-hidden="true"
          focusable="false"
        >
          {/* Mown stripes and markings: the goal line, six-yard box, penalty area and spot. */}
          <g className="goalpost-game__stripes">
            {[40, 56, 72, 88].map((y) => (
              <rect key={y} x="0" y={y} width={STAGE_WIDTH} height="8" />
            ))}
          </g>
          <g className="goalpost-game__markings">
            <line x1="0" y1={GOAL_LINE_Y} x2={STAGE_WIDTH} y2={GOAL_LINE_Y} />
            <path d={`M 18 ${GOAL_LINE_Y} L 14 44 L 86 44 L 82 ${GOAL_LINE_Y}`} />
            <path d={`M 6 ${GOAL_LINE_Y} L 1 72 L 99 72 L 94 ${GOAL_LINE_Y}`} />
            <path d="M 40 72 Q 50 79 60 72" />
            <circle cx="50" cy="60" r="0.8" />
          </g>
          <Goal netId={netId} />
          <g className="goalpost-game__target" data-testid="goalpost-target">
            <circle cx={target.x} cy={target.y} r={TARGET_RADIUS} />
            <circle cx={target.x} cy={target.y} r={TARGET_RADIUS * 0.55} />
            <circle cx={target.x} cy={target.y} r={0.8} className="goalpost-game__target-centre" />
          </g>
          {/* A ball in the net sits behind the frame; otherwise it's in front. */}
          {!gameOver && inNet && <Football {...shownBall} clipId={ballClipId} />}
          <Woodwork />
          {aimLine && (
            <g className="goalpost-game__aim" data-testid="goalpost-aim">
              <line x1={ball.x} y1={ball.y} x2={ball.x + aimLine.x} y2={ball.y + aimLine.y} />
              <circle cx={ball.x + aimLine.x} cy={ball.y + aimLine.y} r="1" />
            </g>
          )}
          {!gameOver && !inNet && <Football {...shownBall} clipId={ballClipId} />}
        </svg>

        {/* Stays mounted while the ball is in the air (its handlers ignore
            input then), so a keyboard player keeps focus between shots. */}
        {!gameOver && (
          <div
            ref={ballHandleRef}
            className="goalpost-game__ball-handle"
            style={{ left: `${(ball.x / STAGE_WIDTH) * 100}%`, top: `${(ball.y / STAGE_HEIGHT) * 100}%` }}
            role="button"
            tabIndex={0}
            aria-disabled={shot ? true : undefined}
            aria-label="Football. Pull it back away from the goal and let go to shoot."
            aria-describedby={hintId}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handlePointerCancel}
            onKeyDown={handleKeyDown}
            onBlur={() => !dragRef.current && setAim(null)}
          />
        )}

        <p className="goalpost-game__message" aria-live="polite" data-outcome={result?.outcome}>
          {result && <span key={result.count}>{OUTCOME_MESSAGES[result.outcome]}</span>}
        </p>

        {gameOver && (
          <div className="goalpost-game__full-time">
            <p className="goalpost-game__full-time-title">Full time</p>
            <p>
              You scored {score} {score === 1 ? 'point' : 'points'}
              {newBest && ', a new best!'}
            </p>
            <Button ref={playAgainRef} variant="secondary" onClick={playAgain}>
              Play again
            </Button>
          </div>
        )}
      </div>

      <dl className="goalpost-game__scores">
        <div>
          <dt>Points</dt>
          <dd data-testid="goalpost-score">{score}</dd>
        </div>
        <div>
          <dt>Balls left</dt>
          <dd data-testid="goalpost-balls-left">{ballsLeft}</dd>
        </div>
        <div>
          <dt>Best</dt>
          <dd data-testid="goalpost-best">{best}</dd>
        </div>
      </dl>
      <p id={hintId} className="goalpost-game__hint">
        Pull the ball back, away from where you want it to go, and let go to kick it: the further you pull, the harder
        the shot. Hit the target for {BULLSEYE_POINTS} points. With a keyboard, aim with the arrow keys and press Space.
      </p>
    </div>
  );
}
