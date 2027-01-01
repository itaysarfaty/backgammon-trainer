import { config } from '../config';
import { BAR, type Board, HOME_TOP, OFF, opposite, type Step } from '../domain/board';
import { hitThreat, type HitThreat } from '../domain/hit-chance';
import type { Lesson } from '../domain/lesson';
import { checkerMoves, Play } from '../domain/play';
import { Position } from '../domain/position';
import { opponentOf, type Side } from '../domain/side';
import { learnedLesson } from './lesson-finder';
import type { GradedPlay } from './records';

/** One short sentence about each move, so that the two can be compared at a glance. */
interface Contrast {
  readonly played: string;
  readonly best: string;
}

export interface Explanation extends Contrast {
  /** What to learn from it, or null if my move was the best one and teaches nothing in particular. */
  readonly why: Why | null;
}

/** One sentence, and what to see on the board with it. */
export interface Why {
  readonly sentence: string;
  /** Which move the board shows. */
  readonly shows: 'played' | 'best';
  readonly tone: 'good' | 'bad';
  readonly marks: readonly Mark[];
}

/** Checkers on one point that the sentence is about. */
export interface Mark {
  readonly side: Side;
  /** In the numbering of that side. */
  readonly point: number;
  /** How many, from the top of the stack. */
  readonly count: number;
}

/**
 * Names the one difference between my move and the best one that matters most to a learner: the lesson when
 * the position teaches one, or else something seen on the two boards, or else what the engine's numbers say.
 */
export function explain(graded: GradedPlay): Explanation {
  const comparison = compareBoards(graded);
  const lesson = learnedLesson(graded);
  if (graded.loss === 0) {
    const reason = lesson && LESSON_TEXT[lesson];
    const praise = reason ? reason.best : 'You found the best move.';
    return { played: praise, best: praise, why: reason && showPlaced(graded, reason.why) };
  }
  const reason = lesson ? LESSON_TEXT[lesson] : findReason(comparison);
  if (reason) return { played: reason.played, best: reason.best, why: showReason(graded, comparison, reason) };
  const cost = costOf(graded);
  return {
    ...(isRiskier(comparison) ? contrastRisks(cost) : compareOutlooks(graded)),
    why: showPlaced(graded, tellGain(cost)),
  };
}

function showReason(graded: GradedPlay, { mine, best }: BoardComparison, { shows = 'placed', why }: Reason): Why {
  if (shows === 'exposed') {
    const avoidable = mine.threatened.filter((point) => !best.threatened.includes(point));
    const points = avoidable.length > 0 ? avoidable : mine.threatened;
    if (points.length > 0 && mine.risk > best.risk) {
      const ending = avoidable.length > 0 ? 'can be captured.' : 'can be captured more easily.';
      return {
        sentence: points.length === 1 ? `This checker ${ending}` : `These ${points.length} checkers ${ending}`,
        shows: 'played',
        tone: 'bad',
        marks: points.map((point) => ({ side: graded.position.side, point, count: 1 })),
      };
    }
  }
  if (shows === 'missed') {
    const points = missedHits(graded);
    if (points.length > 0) {
      const which = points.length === 1 ? 'this checker' : `these ${points.length} checkers`;
      return {
        sentence: `You could have sent ${which} back to the start.`,
        shows: 'played',
        tone: 'good',
        marks: points.map((point) => ({ side: opponentOf(graded.position.side), point, count: 1 })),
      };
    }
  }
  return showPlaced(graded, why, shows === 'pairs');
}

/** Where the best move hits a checker that my move left alone, in the opponent's numbering. */
function missedHits({ position: data, played, best }: GradedPlay): number[] {
  const { board, side } = Position.fromData(data);
  const mine = Play.from(board, side, played.steps).result;
  const points: number[] = [];
  let current = board;
  for (const step of best.steps) {
    const there = opposite(step.to);
    if (current.hits(side, step.to) && mine.count(opponentOf(side), there) > 0) points.push(there);
    current = current.step(side, step);
  }
  return points;
}

/** Marks what the best move has on the board and mine hasn't: new pairs if the reason is about pairs, or else checkers. */
function showPlaced({ position: data, played, best, loss }: GradedPlay, sentence: string, wantsPairs = false): Why {
  const { board, side } = Position.fromData(data);
  const after = Play.from(board, side, best.steps).result;
  const other = loss === 0 ? board : Play.from(board, side, played.steps).result;
  const onBoard = after.occupiedPoints(side).filter((point) => point < BAR);
  const pairs = onBoard.filter((point) => after.holds(side, point) && !other.holds(side, point));
  const marks =
    wantsPairs && pairs.length > 0
      ? pairs.map((point) => ({ side, point, count: after.count(side, point) }))
      : onBoard
          .map((point) => ({ side, point, count: after.count(side, point) - other.count(side, point) }))
          .filter(({ count }) => count > 0);
  return { sentence, shows: 'best', tone: 'good', marks };
}

/** What the best move wins me, when the boards show no reason. */
function tellGain({ kind, played, best }: Cost): string {
  const games = Math.abs(outOf100(best) - outOf100(played));
  if (games === 0) return 'This is only a little better.';
  switch (kind) {
    case 'win':
      return `The best move wins ${games} more ${games === 1 ? 'game' : 'games'} in 100.`;
    case 'win double':
      return `The best move wins double ${games} more ${games === 1 ? 'time' : 'times'} in 100.`;
    case 'lose double':
      return `The best move loses double ${games} fewer ${games === 1 ? 'time' : 'times'} in 100.`;
    case 'win triple':
      return `The best move wins triple ${games} more ${games === 1 ? 'time' : 'times'} in 100.`;
    case 'lose triple':
      return `The best move loses triple ${games} fewer ${games === 1 ? 'time' : 'times'} in 100.`;
  }
}

interface Cost {
  readonly kind: 'win' | 'win double' | 'lose double' | 'win triple' | 'lose triple';
  readonly played: number;
  readonly best: number;
}

/** The outcome that lost me the most points. Wins count twice, because each one is also a game not lost. */
function costOf({ played: { evaluation: played }, best: { evaluation: best } }: GradedPlay): Cost {
  const win = { kind: 'win', played: played.win, best: best.win, points: 2 * (best.win - played.win) } as const;
  const costs = [
    win,
    {
      kind: 'win double',
      played: played.winGammon,
      best: best.winGammon,
      points: best.winGammon - played.winGammon,
    },
    {
      kind: 'lose double',
      played: played.loseGammon,
      best: best.loseGammon,
      points: played.loseGammon - best.loseGammon,
    },
    {
      kind: 'win triple',
      played: played.winBackgammon,
      best: best.winBackgammon,
      points: best.winBackgammon - played.winBackgammon,
    },
    {
      kind: 'lose triple',
      played: played.loseBackgammon,
      best: best.loseBackgammon,
      points: played.loseBackgammon - best.loseBackgammon,
    },
  ] as const;
  // A difference that gets lost in rounding would show two equal figures.
  const visible = costs.filter(({ played, best, points }) => points > 0 && outOf100(played) !== outOf100(best));
  const { kind, played: mine, best: other } = [...visible].sort((a, b) => b.points - a.points)[0] ?? win;
  return { kind, played: mine, best: other };
}

/** A share as people say it: so many out of a hundred. */
function outOf100(share: number): number {
  return Math.round(share * 100);
}

interface Reason extends Contrast {
  readonly hint: string;
  /** What makes the best move good, as something to remember. It has to be true in every such position. */
  readonly why: string;
  /** What the board marks: what the best move has placed, unless this says otherwise. */
  readonly shows?: 'placed' | 'pairs' | 'missed' | 'exposed';
}

const LESSON_TEXT: Record<Lesson, Reason> = {
  hit: {
    played: 'Misses a chance to capture.',
    best: 'Captures a checker, so it has to start over.',
    hint: 'You can capture a checker here.',
    why: 'A captured checker has to start over.',
    shows: 'missed',
  },
  'hold fire': {
    played: 'Captures, but it isn’t worth it here.',
    best: 'Does something better than capturing.',
    hint: 'Capturing isn’t the best idea here.',
    why: 'Here, this is worth more than capturing.',
  },
  'pair up': {
    played: 'Misses a pair near your home.',
    best: 'Makes a safe pair near your home.',
    hint: 'You can make a new pair near your home.',
    why: 'Checkers in a pair can’t be captured.',
    shows: 'pairs',
  },
  'stay safe': {
    played: 'Leaves a checker where it can be captured.',
    best: 'Leaves no checker where it can be captured.',
    hint: 'You can move without leaving a checker alone.',
    why: 'Only a checker that stands alone can be captured.',
    shows: 'exposed',
  },
  'be bold': {
    played: 'Too careful. A risk pays off here.',
    best: 'Takes a risk that pays off.',
    hint: 'Playing it safe isn’t the best idea here.',
    why: 'This risk wins you more than it loses.',
  },
  run: {
    played: 'Stays in the computer’s home too long.',
    best: 'Gets out of the computer’s home.',
    hint: 'Look at your checkers in the computer’s home.',
    why: 'Checkers left in the computer’s home can get stuck.',
  },
  wait: {
    played: 'Leaves the computer’s home too early.',
    best: 'Waits in the computer’s home.',
    hint: 'Your checkers in the computer’s home can wait.',
    why: 'Here, waiting is worth more than leaving.',
  },
  'take off': {
    played: 'Misses a chance to take a checker off.',
    best: 'Takes a checker off.',
    hint: 'You can take a checker off.',
    why: 'The first to take all 15 off wins.',
  },
  'come home': {
    played: 'Misses a chance to bring a checker home.',
    best: 'Brings a checker home.',
    hint: 'You can bring a checker home.',
    why: 'You need all 15 home before you can take any off.',
  },
};

/** The best move leaves me easier to hit, and nothing on the board shows what for. */
function contrastRisks({ kind }: Cost): Contrast {
  return { played: `Safer, but you ${LOSS_TEXT[kind]}.`, best: 'Easier to capture, but worth the risk.' };
}

const LOSS_TEXT: Record<Cost['kind'], string> = {
  win: 'win less often',
  'win double': 'win double less often',
  'lose double': 'lose double more often',
  'win triple': 'win triple less often',
  'lose triple': 'lose triple more often',
};

/**
 * Points at what the best move does, without giving the move away. It is the
 * same fact that the explanation opens with.
 */
export function hintFor(graded: GradedPlay): string {
  const lesson = learnedLesson(graded);
  if (lesson) return LESSON_TEXT[lesson].hint;
  const comparison = compareBoards(graded);
  const reason = findReason(comparison);
  if (reason) return reason.hint;
  if (isRiskier(comparison)) return 'You can afford a bolder move here.';
  const startsOf = ({ steps }: GradedPlay['played']) =>
    checkerMoves(steps)
      .map(({ from }) => from)
      .sort()
      .join();
  return startsOf(graded.played) === startsOf(graded.best)
    ? 'You picked the right checkers, but they have a better place to go.'
    : 'Try a different checker.';
}

interface BoardComparison {
  readonly best: Outcome;
  readonly mine: Outcome;
  /** Whether the sides still have to pass each other after my move or the best one. */
  readonly hasContact: boolean;
}

function isRiskier({ best, mine }: BoardComparison): boolean {
  return best.risk - mine.risk >= config.feedback.explainMinRisk;
}

/** The first thing in this list that the best move does better. */
function findReason({ best, mine, hasContact }: BoardComparison): Reason | undefined {
  const reasons: readonly (Reason & { readonly applies: boolean })[] = [
    { applies: best.hits > mine.hits && mine.hits === 0, ...LESSON_TEXT.hit },
    {
      applies: best.hits > mine.hits,
      played: 'Could capture one more checker.',
      best: 'Captures one more checker.',
      hint: 'You can capture more than one checker.',
      why: 'Every captured checker has to start over.',
      shows: 'missed',
    },
    {
      applies: mine.risk - best.risk >= config.feedback.explainMinRisk,
      played: `You can be captured on ${nameShare(mine.risk)}.`,
      best: best.risk === 0 ? 'You can’t be captured.' : 'You’re harder to capture.',
      hint: 'You can leave your checkers safer than that.',
      why: 'Only a checker that stands alone can be captured.',
      shows: 'exposed',
    },
    {
      applies: best.off > mine.off,
      played: 'Takes fewer checkers off.',
      best: 'Takes more checkers off.',
      hint: 'You can take more checkers off.',
      why: 'The first to take all 15 off wins.',
    },
    {
      applies: hasContact && best.wall > mine.wall && best.wall >= config.feedback.explainMinWall,
      played: 'Leaves your wall of pairs shorter.',
      best: 'Builds a longer wall of pairs.',
      hint: 'You can build a longer wall of pairs.',
      why: 'A long wall of pairs is hard to get past.',
      shows: 'pairs',
    },
    {
      applies: hasContact && best.homePairs > mine.homePairs,
      played: 'Has fewer safe pairs near your home.',
      best: 'Has more safe pairs near your home.',
      hint: 'You can guard one more spot near your home with a pair.',
      why: 'Pairs near your home block captured checkers.',
      shows: 'pairs',
    },
    {
      applies: hasContact && best.farBack < mine.farBack,
      played: 'Leaves more behind in the computer’s home.',
      best: 'Gets out of the computer’s home.',
      hint: 'Look at your checkers in the computer’s home.',
      why: 'Checkers left in the computer’s home can get stuck.',
    },
    {
      applies: !hasContact && best.outside < mine.outside,
      played: 'Brings fewer checkers home.',
      best: 'Brings more checkers home.',
      hint: 'You can bring more checkers home.',
      why: 'You need all 15 home before you can take any off.',
    },
  ];
  return reasons.find(({ applies }) => applies);
}

/** Words for a share of the computer's rolls. The exact share is among the numbers. */
function nameShare(chance: number): string {
  if (chance >= 0.85) return 'almost every roll';
  if (chance >= 0.6) return 'most rolls';
  if (chance >= 0.4) return 'about half the rolls';
  return chance >= 0.2 ? 'some rolls' : 'a few rolls';
}

/** What can be seen on the board after a play. */
interface Outcome {
  readonly hits: number;
  /** How likely the computer is to be able to hit with its next roll. */
  readonly risk: number;
  /** Where my checkers stand that it can hit. */
  readonly threatened: HitThreat['points'];
  readonly off: number;
  /** The most pairs in a row with a computer checker still behind them. */
  readonly wall: number;
  readonly homePairs: number;
  /** Checkers in the computer's home, or hit. */
  readonly farBack: number;
  /** Checkers that aren't home yet. */
  readonly outside: number;
}

function compareBoards({ position: data, played, best }: GradedPlay): BoardComparison {
  const { board, side } = Position.fromData(data);
  const after = (steps: readonly Step[]) => Play.from(board, side, steps).result;
  const [bestBoard, myBoard] = [after(best.steps), after(played.steps)];
  return {
    best: outcomeOf(board, bestBoard, side),
    mine: outcomeOf(board, myBoard, side),
    hasContact: bestBoard.hasContact() || myBoard.hasContact(),
  };
}

function outcomeOf(before: Board, after: Board, side: Side): Outcome {
  const opponent = opponentOf(side);
  const points = after.occupiedPoints(side);
  const threat = hitThreat(after, opponent);
  const checkersWhere = (isIncluded: (point: number) => boolean) =>
    points.filter(isIncluded).reduce((total, point) => total + after.count(side, point), 0);
  return {
    hits: after.count(opponent, BAR) - before.count(opponent, BAR),
    risk: threat.chance,
    threatened: threat.points,
    off: after.count(side, OFF),
    wall: longestWall(after, side),
    homePairs: points.filter((point) => point <= HOME_TOP && after.holds(side, point)).length,
    farBack: checkersWhere((point) => point >= opposite(HOME_TOP)),
    outside: checkersWhere((point) => point > HOME_TOP),
  };
}

function longestWall(board: Board, side: Side): number {
  const rearmostEnemy = opposite(board.rearmost(opponentOf(side)));
  let longest = 0;
  let length = 0;
  for (let point = BAR - 1; point > rearmostEnemy; point--) {
    length = board.holds(side, point) ? length + 1 : 0;
    longest = Math.max(longest, length);
  }
  return longest;
}

/** What the engine's numbers say, when the boards show no reason: the biggest gain of the best move. */
function compareOutlooks({ best: { evaluation: best }, played: { evaluation: played } }: GradedPlay): Contrast {
  const gains = [
    { gain: best.win - played.win, played: 'Wins less often.', best: 'Wins more often.' },
    { gain: best.winGammon - played.winGammon, played: 'Wins double less often.', best: 'Wins double more often.' },
    { gain: played.loseGammon - best.loseGammon, played: 'Loses double more often.', best: 'Loses double less often.' },
    { gain: best.winBackgammon - played.winBackgammon, played: 'Wins triple less often.', best: 'Wins triple more often.' },
    { gain: played.loseBackgammon - best.loseBackgammon, played: 'Loses triple more often.', best: 'Loses triple less often.' },
  ].filter(({ gain }) => gain >= config.feedback.explainMinChange);
  const [biggest] = gains.sort((a, b) => b.gain - a.gain);
  return biggest ?? { played: 'Works out a little worse.', best: 'Works out a little better.' };
}
