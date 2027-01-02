import { config } from '../config';
import { BAR, type Board, HOME_TOP, OFF, opposite, type Step } from '../domain/board';
import { hitThreat, type HitThreat } from '../domain/hit-chance';
import type { Lesson } from '../domain/lesson';
import { checkerMoves, Play } from '../domain/play';
import { Position } from '../domain/position';
import { opponentOf, type Side } from '../domain/side';
import { learnedLesson } from './lesson-finder';
import type { GradedPlay } from './records';

/** What to learn from a move: one short sentence about each of the two, so that they can be compared at a glance. */
export interface Explanation {
  readonly played: Remark;
  readonly best: Remark;
}

/** One sentence about a move, and the checkers on the board after it that the sentence is about. */
export interface Remark {
  readonly sentence: string;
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
    const praise = reason ? remarkOnBest(graded, reason) : plain('You found the best move.');
    return { played: praise, best: praise };
  }
  const reason = lesson ? LESSON_TEXT[lesson] : findReason(comparison);
  if (reason) return { played: remarkOnMine(graded, comparison, reason), best: remarkOnBest(graded, reason) };
  const cost = costOf(graded);
  return isRiskier(comparison)
    ? {
        played: plain(`Safer, but you ${LOSS_TEXT[cost.kind]}.`),
        best: plain('Easier to capture, but worth the risk.'),
      }
    : { played: plain(compareOutlooks(graded)), best: plain(tellGain(cost)) };
}

function plain(sentence: string): Remark {
  return { sentence, tone: 'good', marks: [] };
}

/** Points at the checkers that my move left open or could have hit, if it's about them. */
function remarkOnMine(graded: GradedPlay, { mine, best }: BoardComparison, { shows, played }: Reason): Remark {
  if (shows === 'exposed') {
    const avoidable = mine.threatened.filter((point) => !best.threatened.includes(point));
    const points = avoidable.length > 0 ? avoidable : mine.threatened;
    if (points.length > 0 && mine.risk > best.risk) {
      const ending = avoidable.length > 0 ? 'can be captured.' : 'can be captured more easily.';
      return {
        sentence: points.length === 1 ? `This checker ${ending}` : `These ${points.length} checkers ${ending}`,
        tone: 'bad',
        marks: points.map((point) => ({ side: graded.position.side, point, count: 1 })),
      };
    }
  }
  if (shows === 'missed') {
    const points = missedHits(graded);
    if (points.length > 0) {
      return {
        sentence: `You could have captured ${points.length === 1 ? 'this checker' : `these ${points.length} checkers`}.`,
        tone: 'good',
        marks: points.map((point) => ({ side: opponentOf(graded.position.side), point, count: 1 })),
      };
    }
  }
  return plain(played);
}

/** Marks the new pairs, if it's about pairs. A pair can have a checker that didn't move, so no arrow shows it. */
function remarkOnBest({ position: data, played, best, loss }: GradedPlay, { shows, best: sentence }: Reason): Remark {
  if (shows !== 'pairs') return plain(sentence);
  const { board, side } = Position.fromData(data);
  const after = Play.from(board, side, best.steps).result;
  const other = loss === 0 ? board : Play.from(board, side, played.steps).result;
  const pairs = after
    .occupiedPoints(side)
    .filter((point) => point < BAR && after.holds(side, point) && !other.holds(side, point));
  return { ...plain(sentence), marks: pairs.map((point) => ({ side, point, count: after.count(side, point) })) };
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

/** What the best move wins me, when the boards show no reason. */
function tellGain({ kind, played, best }: Cost): string {
  const games = Math.abs(outOf100(best) - outOf100(played));
  if (games === 0) return 'This is only a little better.';
  switch (kind) {
    case 'win':
      return `It wins ${games} more ${games === 1 ? 'game' : 'games'} in 100.`;
    case 'win double':
      return `It wins double ${games} more ${games === 1 ? 'time' : 'times'} in 100.`;
    case 'lose double':
      return `It loses double ${games} fewer ${games === 1 ? 'time' : 'times'} in 100.`;
    case 'win triple':
      return `It wins triple ${games} more ${games === 1 ? 'time' : 'times'} in 100.`;
    case 'lose triple':
      return `It loses triple ${games} fewer ${games === 1 ? 'time' : 'times'} in 100.`;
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

interface Reason {
  /** What my move does worse. */
  readonly played: string;
  /** What makes the best move good, as something to remember. It has to be true in every such position. */
  readonly best: string;
  readonly hint: string;
  /** The checkers that the board marks. */
  readonly shows?: 'pairs' | 'missed' | 'exposed';
}

const LESSON_TEXT: Record<Lesson, Reason> = {
  hit: {
    played: 'Misses a chance to capture.',
    best: 'Captures a checker, so it has to start over.',
    hint: 'You can capture a checker here.',
    shows: 'missed',
  },
  'hold fire': {
    played: 'Captures, but it isn’t worth it here.',
    best: 'Here, this is worth more than capturing.',
    hint: 'Capturing isn’t the best idea here.',
  },
  'pair up': {
    played: 'Misses a pair near your home.',
    best: 'Checkers in a pair can’t be captured.',
    hint: 'You can make a new pair near your home.',
    shows: 'pairs',
  },
  'stay safe': {
    played: 'Leaves a checker where it can be captured.',
    best: 'Leaves no checker where it can be captured.',
    hint: 'You can move without leaving a checker alone.',
    shows: 'exposed',
  },
  'be bold': {
    played: 'Too careful. A risk pays off here.',
    best: 'This risk wins you more than it loses.',
    hint: 'Playing it safe isn’t the best idea here.',
  },
  run: {
    played: 'Stays in the computer’s home too long.',
    best: 'Checkers left in the computer’s home can get stuck.',
    hint: 'Look at your checkers in the computer’s home.',
  },
  wait: {
    played: 'Leaves the computer’s home too early.',
    best: 'Here, waiting is worth more than leaving.',
    hint: 'Your checkers in the computer’s home can wait.',
  },
  'take off': {
    played: 'Misses a chance to take a checker off.',
    best: 'The first to take all 15 off wins.',
    hint: 'You can take a checker off.',
  },
  'come home': {
    played: 'Misses a chance to bring a checker home.',
    best: 'You need all 15 home before you can take any off.',
    hint: 'You can bring a checker home.',
  },
};

/** What careful play cost me, when the best move leaves me easier to hit. */
const LOSS_TEXT: Record<Cost['kind'], string> = {
  win: 'win less often',
  'win double': 'win double less often',
  'lose double': 'lose double more often',
  'win triple': 'win triple less often',
  'lose triple': 'lose triple more often',
};

/**
 * Points at what the best move does, without giving the move away. It is the
 * same fact that the explanation gives.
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
    ? 'Right checkers, but there’s a better place.'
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
      shows: 'missed',
    },
    {
      applies: mine.risk - best.risk >= config.feedback.explainMinRisk,
      played: `You can be captured on ${nameShare(mine.risk)}.`,
      best: best.risk === 0 ? 'You can’t be captured.' : 'You’re harder to capture.',
      hint: 'You can leave your checkers safer than that.',
      shows: 'exposed',
    },
    {
      applies: best.off > mine.off,
      played: 'Takes fewer checkers off.',
      best: 'The first to take all 15 off wins.',
      hint: 'You can take more checkers off.',
    },
    {
      applies: hasContact && best.wall > mine.wall && best.wall >= config.feedback.explainMinWall,
      played: 'Leaves your wall of pairs shorter.',
      best: 'A long wall of pairs is hard to get past.',
      hint: 'You can build a longer wall of pairs.',
      shows: 'pairs',
    },
    {
      applies: hasContact && best.homePairs > mine.homePairs,
      played: 'Has fewer safe pairs near your home.',
      best: 'Pairs near your home block captured checkers.',
      hint: 'You can keep more pairs near your home.',
      shows: 'pairs',
    },
    {
      applies: hasContact && best.farBack < mine.farBack,
      played: 'Leaves more behind in the computer’s home.',
      best: 'Checkers left in the computer’s home can get stuck.',
      hint: 'Look at your checkers in the computer’s home.',
    },
    {
      applies: !hasContact && best.outside < mine.outside,
      played: 'Brings fewer checkers home.',
      best: 'You need all 15 home before you can take any off.',
      hint: 'You can bring more checkers home.',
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

/** What the engine's numbers say about my move, when the boards show no reason: its biggest loss. */
function compareOutlooks({ best: { evaluation: best }, played: { evaluation: played } }: GradedPlay): string {
  const losses = [
    { loss: best.win - played.win, sentence: 'Wins less often.' },
    { loss: best.winGammon - played.winGammon, sentence: 'Wins double less often.' },
    { loss: played.loseGammon - best.loseGammon, sentence: 'Loses double more often.' },
    { loss: best.winBackgammon - played.winBackgammon, sentence: 'Wins triple less often.' },
    { loss: played.loseBackgammon - best.loseBackgammon, sentence: 'Loses triple more often.' },
  ].filter(({ loss }) => loss >= config.feedback.explainMinChange);
  const [biggest] = losses.sort((a, b) => b.loss - a.loss);
  return biggest?.sentence ?? 'Works out a little worse.';
}
