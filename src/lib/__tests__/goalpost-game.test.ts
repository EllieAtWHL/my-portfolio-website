import {
  BALL_RADIUS_AT_GOAL,
  BULLSEYE_POINTS,
  FURTHEST_SHOT,
  NEAREST_SHOT,
  CROSSBAR_Y,
  GOAL_LINE_Y,
  GOAL_POINTS,
  LEFT_POST,
  RIGHT_POST,
  SHOT_DURATION_MS,
  TARGET_RADIUS,
  ballFrameAt,
  crossbarPower,
  radiusAt,
  reachPower,
  kickFromDrag,
  randomBallPosition,
  randomTarget,
  resolveShot,
  type Point,
} from '../goalpost-game';

const ball: Point = { x: 50, y: 68 };
// Far from anything a straight shot down the middle would hit.
const farTarget: Point = { x: 30, y: 15 };
const up = (power: number): Point => ({ x: 0, y: -power });
const CROSSBAR_POWER = crossbarPower(ball.y - GOAL_LINE_Y);

describe('kickFromDrag', () => {
  it('kicks the opposite way to the pull, like drawing a foot back', () => {
    expect(kickFromDrag({ x: 3, y: 20 })).toEqual({ x: -3, y: -20 });
  });
});

describe('resolveShot', () => {
  it('ignores a tap or a kick that does not go towards the goal, so no ball is used', () => {
    expect(resolveShot(ball, { x: 1, y: -1 }, farTarget)).toBeNull();
    expect(resolveShot(ball, { x: 0, y: 20 }, farTarget)).toBeNull();
    expect(resolveShot(ball, { x: 20, y: 0 }, farTarget)).toBeNull();
  });

  it('scores a goal for a straight shot under the bar', () => {
    const shot = resolveShot(ball, up(18), farTarget);
    expect(shot?.outcome).toBe('goal');
    expect(shot?.points).toBe(GOAL_POINTS);
    expect(shot?.arrival.x).toBeCloseTo(50);
    expect(shot?.arrival.y).toBeLessThan(GOAL_LINE_Y);
    expect(shot?.arrival.y).toBeGreaterThan(CROSSBAR_Y);
  });

  it('gives bullseye points for a shot that arrives on the target', () => {
    const plain = resolveShot(ball, up(18), farTarget)!;
    const shot = resolveShot(ball, up(18), plain.arrival);
    expect(shot?.outcome).toBe('bullseye');
    expect(shot?.points).toBe(BULLSEYE_POINTS);
  });

  it('misses the target just outside its rings', () => {
    const plain = resolveShot(ball, up(18), farTarget)!;
    const shot = resolveShot(ball, up(18), { x: plain.arrival.x + TARGET_RADIUS + 0.5, y: plain.arrival.y });
    expect(shot?.outcome).toBe('goal');
  });

  it('falls short when the kick is too soft to reach the goal line', () => {
    const shot = resolveShot(ball, up(6), farTarget);
    expect(shot?.outcome).toBe('short');
    expect(shot?.points).toBe(0);
    expect(shot?.arrival.y).toBeGreaterThan(GOAL_LINE_Y);
  });

  it('goes over the bar when the kick is too hard', () => {
    expect(resolveShot(ball, up(CROSSBAR_POWER + 5), farTarget)?.outcome).toBe('over');
  });

  it('hits the bar when it arrives level with it', () => {
    expect(resolveShot(ball, up(CROSSBAR_POWER), farTarget)?.outcome).toBe('bar');
  });

  it('goes wide outside the posts, and checks against the drawn posts', () => {
    // Aimed so the line crosses the goal line well outside the left post.
    const distance = ball.y - GOAL_LINE_Y;
    const kick = (goalLineX: number): Point => {
      const x = ((goalLineX - ball.x) / distance) * 15;
      return { x, y: -15 };
    };
    expect(resolveShot(ball, kick(LEFT_POST - 8), farTarget)?.outcome).toBe('wide');
    expect(resolveShot(ball, kick(RIGHT_POST + 8), farTarget)?.outcome).toBe('wide');
    expect(resolveShot(ball, kick(LEFT_POST), farTarget)?.outcome).toBe('post');
    expect(resolveShot(ball, kick(RIGHT_POST - 0.5), farTarget)?.outcome).toBe('post');
    expect(resolveShot(ball, kick(LEFT_POST + 6), farTarget)?.outcome).toBe('goal');
  });

  it('needs a harder kick from further out', () => {
    const near = { x: 50, y: GOAL_LINE_Y + NEAREST_SHOT };
    const far = { x: 50, y: GOAL_LINE_Y + FURTHEST_SHOT };
    // The same kick that scores from close in falls short from far out...
    expect(resolveShot(near, up(10), farTarget)?.outcome).toBe('goal');
    expect(resolveShot(far, up(10), farTarget)?.outcome).toBe('short');
    // ...and the one that scores from far out is over the bar from close in.
    expect(resolveShot(far, up(28), farTarget)?.outcome).toBe('goal');
    expect(resolveShot(near, up(28), farTarget)?.outcome).toBe('over');
  });

  it('caps the power, so an enormous kick is simply over the bar', () => {
    expect(resolveShot(ball, up(500), farTarget)?.outcome).toBe('over');
  });
});

describe('ballFrameAt', () => {
  it('starts at the ball and arrives at the goal face, smaller with distance', () => {
    const shot = resolveShot(ball, up(18), farTarget)!;
    const first = ballFrameAt(shot, 0);
    expect(first).toMatchObject({ x: ball.x, y: ball.y, r: radiusAt(ball.y), opacity: 1, groundY: ball.y });

    const arrived = ballFrameAt(shot, 549.9);
    expect(arrived.x).toBeCloseTo(shot.arrival.x, 0);
    expect(arrived.y).toBeCloseTo(shot.arrival.y, 0);
    expect(arrived.r).toBeCloseTo(BALL_RADIUS_AT_GOAL, 1);
  });

  it('keeps the shadow on the ground while the ball rises', () => {
    const shot = resolveShot(ball, up(25), farTarget)!;
    const mid = ballFrameAt(shot, 300);
    expect(mid.groundY).toBeGreaterThan(mid.y);
  });

  it('fades a miss out and leaves a goal in the net', () => {
    const wide = resolveShot(ball, up(CROSSBAR_POWER + 5), farTarget)!;
    expect(ballFrameAt(wide, SHOT_DURATION_MS).opacity).toBe(0);
    const goal = resolveShot(ball, up(18), farTarget)!;
    expect(ballFrameAt(goal, SHOT_DURATION_MS).opacity).toBe(1);
  });

  it('bounces back towards the kicker off the woodwork', () => {
    const bar = resolveShot(ball, up(CROSSBAR_POWER), farTarget)!;
    expect(ballFrameAt(bar, SHOT_DURATION_MS).y).toBeGreaterThan(GOAL_LINE_Y);
  });

  it('leaves a soft shot where it stopped', () => {
    const short = resolveShot(ball, up(6), farTarget)!;
    expect(ballFrameAt(short, SHOT_DURATION_MS)).toMatchObject({ x: short.arrival.x, y: short.arrival.y });
  });
});

describe('radiusAt', () => {
  it('draws the ball bigger the nearer it is', () => {
    expect(radiusAt(GOAL_LINE_Y)).toBe(BALL_RADIUS_AT_GOAL);
    expect(radiusAt(GOAL_LINE_Y + FURTHEST_SHOT)).toBeGreaterThan(radiusAt(GOAL_LINE_Y + NEAREST_SHOT));
  });
});

describe('random positions', () => {
  it('keeps every target inside the goal, clear of the woodwork', () => {
    for (const r of [0, 0.5, 0.999]) {
      const t = randomTarget(() => r);
      expect(t.x - TARGET_RADIUS).toBeGreaterThan(LEFT_POST);
      expect(t.x + TARGET_RADIUS).toBeLessThan(RIGHT_POST);
      expect(t.y - TARGET_RADIUS).toBeGreaterThan(CROSSBAR_Y);
      expect(t.y + TARGET_RADIUS).toBeLessThan(GOAL_LINE_Y);
    }
  });

  it('makes every target reachable for a bullseye', () => {
    for (const r of [0, 0.5, 0.999]) {
      const t = randomTarget(() => r);
      // Aim straight at the target from below it.
      const from = { x: t.x, y: 68 };
      const height = GOAL_LINE_Y - t.y;
      const distance = from.y - GOAL_LINE_Y;
      const reach = reachPower(distance);
      const power = reach + (height / (GOAL_LINE_Y - CROSSBAR_Y)) * (crossbarPower(distance) - reach);
      expect(resolveShot(from, up(power), t)?.outcome).toBe('bullseye');
    }
  });

  it('puts the ball anywhere from close in to far out', () => {
    const near = randomBallPosition(() => 0);
    const far = randomBallPosition(() => 0.999);
    expect(near.y - GOAL_LINE_Y).toBeCloseTo(NEAREST_SHOT);
    expect(far.y - GOAL_LINE_Y).toBeCloseTo(FURTHEST_SHOT, 0);
    expect(near.x).toBeLessThan(LEFT_POST);
    expect(far.x).toBeGreaterThan(RIGHT_POST);
  });
});
