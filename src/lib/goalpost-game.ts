// Geometry and shot physics for the 404 goalpost game (WEB-101), kept pure so
// they can be unit-tested without a browser. Everything is in "stage units":
// the game's SVG viewBox is STAGE_WIDTH x STAGE_HEIGHT, so the goal that's
// drawn is exactly the goal a shot is checked against, at any screen size.

export const STAGE_WIDTH = 100;
export const STAGE_HEIGHT = 100;

// The goal mouth, seen from in front: posts at LEFT_POST/RIGHT_POST, the
// crossbar at CROSSBAR_Y and the goal line (the foot of the posts) at GOAL_LINE_Y.
export const LEFT_POST = 26;
export const RIGHT_POST = 74;
export const CROSSBAR_Y = 12;
export const GOAL_LINE_Y = 32;
export const GOAL_HEIGHT = GOAL_LINE_Y - CROSSBAR_Y;
export const WOODWORK_WIDTH = 1.6;

// The size the ball is drawn at; radiusAt() scales it for distance.
export const BALL_RADIUS = 3.6;
// The ball looks smaller the further away it is, down to this at the goal line.
export const BALL_RADIUS_AT_GOAL = 2.2;
const BALL_RADIUS_GROWTH = 0.03;
export const TARGET_RADIUS = 3.5;

// The nearest and furthest the ball is placed from the goal line, so some
// shots are tap-ins and some need a long, accurate strike.
export const NEAREST_SHOT = 20;
export const FURTHEST_SHOT = 60;

// A drag shorter than this is a tap, not a shot.
export const MIN_DRAG = 4;
// Longer drags are capped here, so the aim line can't leave the stage.
export const MAX_DRAG = 40;
// The power a kick needs grows with the distance to the goal line: below
// reachPower(distance) the ball doesn't get there, and at crossbarPower() it
// arrives level with the crossbar, so any harder is over.
const REACH_PER_UNIT = 0.22;
const POWER_WINDOW = 20;
export const reachPower = (distance: number) => distance * REACH_PER_UNIT;
export const crossbarPower = (distance: number) => reachPower(distance) + POWER_WINDOW;

// How big the ball looks at a given height on the stage: bigger when nearer.
export const radiusAt = (y: number) => BALL_RADIUS_AT_GOAL + Math.max(0, y - GOAL_LINE_Y) * BALL_RADIUS_GROWTH;

export const BALLS_PER_GAME = 10;
export const GOAL_POINTS = 1;
export const BULLSEYE_POINTS = 5;

export type ShotOutcome = 'bullseye' | 'goal' | 'post' | 'bar' | 'wide' | 'over' | 'short';

export interface Point {
  x: number;
  y: number;
}

export interface Shot {
  outcome: ShotOutcome;
  points: number;
  start: Point;
  // Where the ball arrives on screen: on the goal face for a shot that
  // reaches the goal line, or where it stops rolling for one that doesn't.
  arrival: Point;
  // Unit vector the ball travels along, for carrying on past the goal.
  direction: Point;
}

export const OUTCOME_MESSAGES: Record<ShotOutcome, string> = {
  bullseye: `Bullseye! +${BULLSEYE_POINTS}`,
  goal: `Goal! +${GOAL_POINTS}`,
  post: 'Off the post!',
  bar: 'Off the bar!',
  wide: 'Wide!',
  over: 'Over the bar!',
  short: 'Too soft!',
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// The kick a drag makes: the player pulls the ball back, away from where it
// should go, and letting go kicks it the opposite way, like drawing a foot
// back before a kick.
export const kickFromDrag = (drag: Point): Point => ({ x: -drag.x, y: -drag.y });

// Turns a kick (in stage units: its direction is where the ball goes, its
// length how hard) into a shot. Returns null for one that isn't a shot: a tap,
// or one that doesn't go towards the goal, so no ball is used up.
export function resolveShot(ball: Point, kick: Point, target: Point): Shot | null {
  const length = Math.hypot(kick.x, kick.y);
  if (length < MIN_DRAG || kick.y >= 0) return null;

  const power = Math.min(length, MAX_DRAG);
  const direction = { x: kick.x / length, y: kick.y / length };
  // Where the line of the drag crosses the goal line.
  const distanceToGoalLine = ball.y - GOAL_LINE_Y;
  const goalLineX = ball.x + (direction.x / -direction.y) * distanceToGoalLine;

  const reach = reachPower(distanceToGoalLine);
  if (power < reach) {
    const fraction = (power / reach) * 0.85;
    return {
      outcome: 'short',
      points: 0,
      start: ball,
      arrival: {
        x: ball.x + (goalLineX - ball.x) * fraction,
        y: ball.y - distanceToGoalLine * fraction,
      },
      direction,
    };
  }

  // How far above the goal line the ball is when it crosses it.
  const height = ((power - reach) / (crossbarPower(distanceToGoalLine) - reach)) * GOAL_HEIGHT;
  const arrival = { x: goalLineX, y: GOAL_LINE_Y - height };
  const shot = (outcome: ShotOutcome, points = 0): Shot => ({ outcome, points, start: ball, arrival, direction });

  // The ball hits the woodwork if it's within its own radius of a post or the
  // bar; otherwise anything between the posts and under the bar is a goal.
  const touch = WOODWORK_WIDTH / 2 + BALL_RADIUS_AT_GOAL;
  const nearPost = Math.min(Math.abs(goalLineX - LEFT_POST), Math.abs(goalLineX - RIGHT_POST)) <= touch;
  const betweenPosts = goalLineX > LEFT_POST && goalLineX < RIGHT_POST;
  const nearBar = Math.abs(height - GOAL_HEIGHT) <= touch;

  if (height > GOAL_HEIGHT + touch) return shot('over');
  if (nearPost) return shot('post');
  if (!betweenPosts) return shot('wide');
  if (nearBar) return shot('bar');
  if (Math.hypot(arrival.x - target.x, arrival.y - target.y) <= TARGET_RADIUS) {
    return shot('bullseye', BULLSEYE_POINTS);
  }
  return shot('goal', GOAL_POINTS);
}

export interface BallFrame {
  x: number;
  y: number;
  r: number;
  opacity: number;
  // Where the ball's centre would be if it were on the ground right below
  // itself: its shadow goes there, so the gap shows how high the ball is.
  groundY: number;
}

const FLIGHT_MS = 550;
const AFTER_MS = 350;
export const SHOT_DURATION_MS = FLIGHT_MS + AFTER_MS;

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 2;

// Where the ball is drawn `elapsed` ms into a shot: it travels to its arrival
// point, then settles in the net, carries on past the goal, bounces back off
// the woodwork or stops, depending on the outcome.
export function ballFrameAt(shot: Shot, elapsed: number): BallFrame {
  const { start, arrival, direction, outcome } = shot;
  const reachesGoal = outcome !== 'short';
  const startRadius = radiusAt(start.y);
  const arrivalRadius = reachesGoal ? BALL_RADIUS_AT_GOAL : radiusAt(arrival.y);

  if (elapsed < FLIGHT_MS) {
    const t = (outcome === 'short' ? easeOut : (n: number) => n)(elapsed / FLIGHT_MS);
    // A gentle arc on the way, so a lofted shot doesn't fly in a ruler line.
    const lift = reachesGoal ? Math.sin(Math.PI * t) * (GOAL_LINE_Y - arrival.y) * 0.25 : 0;
    return {
      x: lerp(start.x, arrival.x, t),
      y: lerp(start.y, arrival.y, t) - lift,
      r: lerp(startRadius, arrivalRadius, t),
      opacity: 1,
      groundY: lerp(start.y, reachesGoal ? GOAL_LINE_Y : arrival.y, t),
    };
  }

  const t = clamp((elapsed - FLIGHT_MS) / AFTER_MS, 0, 1);
  switch (outcome) {
    case 'goal':
    case 'bullseye':
      // Into the back of the net.
      return {
        x: arrival.x,
        y: arrival.y - t * 1.5,
        r: lerp(arrivalRadius, arrivalRadius * 0.8, t),
        opacity: 1,
        groundY: GOAL_LINE_Y - t * 2,
      };
    case 'wide':
    case 'over':
      return {
        x: arrival.x + direction.x * 12 * t,
        y: arrival.y + direction.y * 12 * t,
        r: arrivalRadius * (1 - 0.3 * t),
        opacity: 1 - t,
        groundY: GOAL_LINE_Y + direction.y * 6 * t,
      };
    case 'post':
    case 'bar':
      // Back towards the kicker, dropping to the ground.
      return {
        x: arrival.x - direction.x * 10 * easeOut(t),
        y: lerp(arrival.y, GOAL_LINE_Y + 12, easeOut(t)),
        r: lerp(arrivalRadius, radiusAt(GOAL_LINE_Y + 12), t),
        opacity: 1,
        groundY: lerp(GOAL_LINE_Y, GOAL_LINE_Y + 12, easeOut(t)),
      };
    case 'short':
      return { x: arrival.x, y: arrival.y, r: arrivalRadius, opacity: 1, groundY: arrival.y };
  }
}

// A new spot for the ball, anywhere from close in to far out, and off to
// either side for a harder angle.
export function randomBallPosition(random: () => number = Math.random): Point {
  const x = 15 + random() * 70;
  const y = GOAL_LINE_Y + NEAREST_SHOT + random() * (FURTHEST_SHOT - NEAREST_SHOT);
  return { x, y };
}

// A new target on the goal face, kept clear of the woodwork so a bullseye is
// always possible.
export function randomTarget(random: () => number = Math.random): Point {
  const margin = TARGET_RADIUS + WOODWORK_WIDTH + BALL_RADIUS_AT_GOAL;
  return {
    x: LEFT_POST + margin + random() * (RIGHT_POST - LEFT_POST - 2 * margin),
    y: CROSSBAR_Y + margin + random() * (GOAL_HEIGHT - 2 * margin),
  };
}
