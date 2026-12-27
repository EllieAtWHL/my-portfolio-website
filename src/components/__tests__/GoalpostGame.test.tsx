import { act, fireEvent, render, screen } from '@testing-library/react';
import { GoalpostGame, HIGH_SCORE_KEY } from '../GoalpostGame';

// jsdom has no PointerEvent, so fireEvent would drop clientX/pointerId.
class TestPointerEvent extends MouseEvent {
  pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
  }
}

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
};

const ballHandle = () => screen.getByRole('button', { name: /football/i });
const score = () => screen.getByTestId('goalpost-score').textContent;
const ballsLeft = () => screen.getByTestId('goalpost-balls-left').textContent;
const message = () => document.querySelector('.goalpost-game__message')?.textContent;

// With reduced motion a shot resolves after a short pause, not an animation.
const kickWithKeyboard = (...keys: string[]) => {
  for (const key of keys) fireEvent.keyDown(ballHandle(), { key });
  fireEvent.keyDown(ballHandle(), { key: ' ' });
  act(() => {
    jest.advanceTimersByTime(700);
  });
};

beforeAll(() => {
  (window as unknown as { PointerEvent: typeof TestPointerEvent }).PointerEvent = TestPointerEvent;
});

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  setReducedMotion(true);
  // The first ball and target are fixed; later ones are placed at random.
  jest.spyOn(Math, 'random').mockReturnValue(0.5);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('GoalpostGame', () => {
  it('starts with ten balls and shows the saved best score', () => {
    localStorage.setItem(HIGH_SCORE_KEY, '12');
    render(<GoalpostGame />);
    expect(score()).toBe('0');
    expect(ballsLeft()).toBe('10');
    expect(screen.getByTestId('goalpost-best')).toHaveTextContent('12');
  });

  it('shoots with the keyboard, and the first target sits right in front of the ball', () => {
    render(<GoalpostGame />);
    kickWithKeyboard();
    expect(message()).toBe('Bullseye! +5');
    expect(score()).toBe('5');
    expect(ballsLeft()).toBe('9');
  });

  it('shows the aim line while aiming with the arrow keys, and Escape clears it', () => {
    render(<GoalpostGame />);
    expect(screen.queryByTestId('goalpost-aim')).not.toBeInTheDocument();
    fireEvent.keyDown(ballHandle(), { key: 'ArrowLeft' });
    expect(screen.getByTestId('goalpost-aim')).toBeInTheDocument();
    fireEvent.keyDown(ballHandle(), { key: 'Escape' });
    expect(screen.queryByTestId('goalpost-aim')).not.toBeInTheDocument();
  });

  it('kicks the opposite way to a pull: pulling down shoots up at the goal', () => {
    render(<GoalpostGame />);
    jest
      .spyOn(document.querySelector('.goalpost-game__pitch')!, 'getBoundingClientRect')
      .mockReturnValue({ width: 100, height: 80, top: 0, left: 0, right: 100, bottom: 80, x: 0, y: 0 } as DOMRect);

    fireEvent.pointerDown(ballHandle(), { clientX: 50, clientY: 68, pointerId: 1 });
    fireEvent.pointerMove(ballHandle(), { clientX: 50, clientY: 86, pointerId: 1 });
    expect(screen.getByTestId('goalpost-aim')).toBeInTheDocument();
    fireEvent.pointerUp(ballHandle(), { clientX: 50, clientY: 86, pointerId: 1 });
    act(() => {
      jest.advanceTimersByTime(700);
    });
    expect(ballsLeft()).toBe('9');
    expect(message()).toMatch(/Goal|Bullseye/);
  });

  it('does not use up a ball for a pull towards the goal (a kick away from it)', () => {
    render(<GoalpostGame />);
    jest
      .spyOn(document.querySelector('.goalpost-game__pitch')!, 'getBoundingClientRect')
      .mockReturnValue({ width: 100 } as DOMRect);
    fireEvent.pointerDown(ballHandle(), { clientX: 50, clientY: 68 });
    fireEvent.pointerUp(ballHandle(), { clientX: 50, clientY: 40 });
    act(() => {
      jest.advanceTimersByTime(700);
    });
    expect(ballsLeft()).toBe('10');
  });

  it('calls full time after ten balls, saves a new best and offers Play again', () => {
    render(<GoalpostGame />);
    // Too hard every time (off the bar), apart from the first bullseye.
    kickWithKeyboard();
    for (let i = 0; i < 9; i++) kickWithKeyboard('ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp');

    expect(ballsLeft()).toBe('0');
    expect(screen.getByText('Full time')).toBeInTheDocument();
    expect(screen.getByText(/You scored 5 points, a new best!/)).toBeInTheDocument();
    expect(localStorage.getItem(HIGH_SCORE_KEY)).toBe('5');
    expect(screen.getByTestId('goalpost-best')).toHaveTextContent('5');
    const playAgain = screen.getByRole('button', { name: 'Play again' });
    expect(playAgain).toHaveFocus();
    expect(screen.queryByRole('button', { name: /football/i })).not.toBeInTheDocument();

    fireEvent.click(playAgain);
    expect(score()).toBe('0');
    expect(ballsLeft()).toBe('10');
    expect(screen.queryByText('Full time')).not.toBeInTheDocument();
  });

  it("doesn't overwrite a better saved score", () => {
    localStorage.setItem(HIGH_SCORE_KEY, '20');
    render(<GoalpostGame />);
    for (let i = 0; i < 10; i++) kickWithKeyboard('ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp');
    expect(screen.getByText(/You scored 0 points$/)).toBeInTheDocument();
    expect(localStorage.getItem(HIGH_SCORE_KEY)).toBe('20');
  });

  it('animates the shot with requestAnimationFrame when motion is allowed', () => {
    setReducedMotion(false);
    let now = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    const frames: FrameRequestCallback[] = [];
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });
    render(<GoalpostGame />);
    fireEvent.keyDown(ballHandle(), { key: 'Enter' });
    // The ball can't be kicked again while it's in the air.
    expect(ballHandle()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(ballHandle(), { key: 'Enter' });
    while (frames.length) {
      now += 100;
      act(() => frames.shift()!(now));
    }
    expect(score()).toBe('5');
    expect(ballsLeft()).toBe('9');
    expect(ballHandle()).not.toHaveAttribute('aria-disabled');
  });

  it('keeps keyboard focus on the ball between shots', () => {
    render(<GoalpostGame />);
    ballHandle().focus();
    kickWithKeyboard();
    expect(ballHandle()).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: ' ' });
    act(() => {
      jest.advanceTimersByTime(700);
    });
    expect(ballsLeft()).toBe('8');
  });
});
