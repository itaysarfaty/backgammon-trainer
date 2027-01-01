import type { Topic } from '../application/advice';
import type { Habit } from '../application/habits';
import type { Situation } from '../application/progress-report';

/** One thing to do, when to do it, and a drawing of it. */
export interface Tip {
  readonly todo: string;
  /** Goes on from there, in one short sentence. */
  readonly when: string;
  readonly drawing: Drawing;
}

/**
 * Eight points of a board, from left to right. My checkers move to the right along the bottom,
 * and to the left along the top, which is where the computer's home is.
 */
export interface Drawing {
  readonly isTop?: boolean;
  /** How many checkers stand on a column before the move. */
  readonly mine: Counts;
  readonly theirs?: Counts;
  /** From one column to another. Column 8 is off the board. */
  readonly moves?: readonly (readonly [from: number, to: number])[];
  /** Columns where a checker of mine is in danger. */
  readonly exposed?: readonly number[];
}

type Counts = Readonly<Record<number, number>>;

const LOOK_FOR_CAPTURES: Drawing = { mine: { 1: 3 }, theirs: { 5: 1 }, moves: [[1, 5]] };
const MAKE_A_PAIR: Drawing = { mine: { 1: 3, 5: 1 }, moves: [[1, 5]] };
const GO_IN_PAIRS: Drawing = { mine: { 1: 2, 6: 2 }, theirs: { 4: 2 }, moves: [[1, 6], [1, 6]] };

const LEADING_TIPS: Record<Situation['theme'], Tip> = {
  opening: { todo: 'Make a pair near your home', when: 'In the first few moves, two together are safe.', drawing: MAKE_A_PAIR },
  race: {
    todo: 'Bring your farthest checkers home first',
    when: 'Once both sides have passed each other, nobody can be captured.',
    drawing: { mine: { 0: 1, 5: 3, 6: 3 }, moves: [[0, 4]] },
  },
  bearoff: {
    todo: 'Take a checker off whenever you can',
    when: 'When all your checkers are home, it’s a race.',
    drawing: { mine: { 3: 2, 5: 3, 6: 1 }, moves: [[6, 8]] },
  },
  blitz: {
    todo: 'Keep capturing lone checkers',
    when: 'When the computer is in your home, don’t let it make a pair.',
    drawing: LOOK_FOR_CAPTURES,
  },
  priming: {
    todo: 'Keep your wall together',
    when: 'When your pairs hold a checker back, move your other checkers.',
    drawing: { mine: { 0: 1, 3: 2, 4: 2, 5: 2, 6: 2 }, theirs: { 7: 1 }, moves: [[0, 2]] },
  },
  holding: {
    todo: 'Keep your other checkers in pairs',
    when: 'While a pair waits near the computer’s home, stay safe elsewhere.',
    drawing: { mine: { 1: 1, 5: 1 }, moves: [[1, 5]] },
  },
  'back game': {
    todo: 'Hold on to both pairs in its home',
    when: 'When you’re far behind, they can still capture a late checker.',
    drawing: { isTop: true, mine: { 4: 2, 6: 2 }, theirs: { 1: 1, 5: 2 } },
  },
};

/** What to do when the computer does it to me. */
const FACING_TIPS: Partial<Record<Situation['theme'], Tip>> = {
  blitz: {
    todo: 'Make a pair in the computer’s home',
    when: 'When it goes after your lone checkers, two together are safe.',
    drawing: { isTop: true, mine: { 7: 1, 3: 1 }, theirs: { 1: 2, 2: 2 }, moves: [[7, 3]] },
  },
  priming: {
    todo: 'Move up to the edge of the wall',
    when: 'When its pairs hold you back, you can jump from there.',
    drawing: { isTop: true, mine: { 7: 1 }, theirs: { 1: 2, 2: 2, 3: 2, 4: 2 }, moves: [[7, 5]] },
  },
  holding: {
    todo: 'Move past its pair two at a time',
    when: 'When its pair waits near your home, two together are safe.',
    drawing: GO_IN_PAIRS,
  },
  'back game': {
    todo: 'Leave no checker alone on the way home',
    when: 'When the computer waits in your home, it only needs one chance.',
    drawing: { mine: { 1: 1, 4: 1 }, theirs: { 6: 2 }, moves: [[1, 4]] },
  },
};

const HABIT_TIPS: Record<Habit, Tip> = {
  hitting: { todo: 'Look for a capture first', when: 'Then check that you’re safe after it.', drawing: LOOK_FOR_CAPTURES },
  safety: {
    todo: 'Check who can reach your lone checkers',
    when: 'Look for it before you confirm a move.',
    drawing: { mine: { 1: 2, 3: 1 }, theirs: { 6: 2 }, exposed: [3] },
  },
  pairs: { todo: 'Bring two checkers together', when: 'Look for a new pair on every roll. It can’t be captured.', drawing: MAKE_A_PAIR },
  leaving: {
    todo: 'Leave its home before a wall goes up',
    when: 'Look at your farthest checkers early in the game.',
    drawing: { isTop: true, mine: { 7: 1, 1: 2 }, theirs: { 4: 2, 5: 2 }, moves: [[7, 1]] },
  },
  finishing: {
    todo: 'Bring every checker home first',
    when: 'Then take one off whenever you can.',
    drawing: { mine: { 0: 1, 5: 3, 6: 3 }, moves: [[0, 4]] },
  },
};

export function tipFor(topic: Topic): Tip {
  if ('habit' in topic) return HABIT_TIPS[topic.habit];
  const { theme, isLeading } = topic.situation;
  return (isLeading ? undefined : FACING_TIPS[theme]) ?? LEADING_TIPS[theme];
}

/** Goes after "You're getting better at". */
export const HABIT_NAME: Record<Habit, string> = {
  hitting: 'choosing when to capture',
  safety: 'choosing when to play it safe',
  pairs: 'making pairs',
  leaving: 'leaving the computer’s home',
  finishing: 'bringing checkers home and off',
};
