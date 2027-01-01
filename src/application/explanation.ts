import { config } from '../config';
import { BAR, type Board, HOME_TOP, OFF, opposite, type Step } from '../domain/board';
import { hitChance, pointsAtRisk } from '../domain/hit-chance';
import type { Lesson } from '../domain/lesson';
import { checkerMoves, Play } from '../domain/play';
import { Position } from '../domain/position';
import { opponentOf, type Side } from '../domain/side';
import type { Evaluation } from './engine';
import { learnedLesson } from './lesson-finder';
import { isMistake } from './mistake-analyzer';
import type { GradedPlay } from './records';

export interface Explanation {
  /** The rule to take away, when the position teaches one and my move followed it or should have. */
  readonly lesson: string | null;
  readonly reason: string;
  /** My points to mark on the board after each move, when the reason speaks of checkers marked "!". */
  readonly atRisk: { readonly played: readonly number[]; readonly best: readonly number[] };
}

/**
 * Says in everyday words how the best move differs from mine, in up to three short
 * sentences: what it does on the board, whether it takes more risk, and what that is
 * worth. The first two are facts about the two boards, and the last comes from the engine.
 * When there is a lesson, it takes the place of the facts about the boards.
 */
export function explain(graded: GradedPlay): Explanation {
  const { played, best, loss } = graded;
  const lesson = learnedLesson(graded);
  const text = lesson && LESSON_TEXT[lesson];
  const comparison = compareBoards(graded);
  const speaksOfRisk = loss > 0 && !text && (findReason(comparison)?.isRisk === true || isRiskier(comparison));
  return {
    lesson: text?.title ?? null,
    reason: [
      ...(loss === 0 ? (text ? [] : ['You found the best move.']) : isMistake(loss) ? [] : ['Almost as good as the best move.']),
      ...(text ? [text.fact] : []),
      ...(loss === 0
        ? []
        : compareMoves([
            ...(text ? [] : describeBoards(comparison)),
            describeOutlook(best.evaluation, played.evaluation),
          ])),
    ].join(' '),
    atRisk: speaksOfRisk
      ? { played: comparison.mine.atRisk(), best: comparison.best.atRisk() }
      : { played: [], best: [] },
  };
}

function compareMoves(sentences: readonly Sentence[]): string[] {
  return sentences.map((says, index) => says(index === 0 ? 'The best move' : 'It'));
}

interface LessonText {
  readonly title: string;
  /** What the good moves have in common. */
  readonly fact: string;
  readonly hint: string;
}

const LESSON_TEXT: Record<Lesson, LessonText> = {
  hit: {
    title: 'Hit when it counts.',
    fact: 'Every good move here hits a computer checker and sends it all the way back.',
    hint: 'You can hit a checker here.',
  },
  'hold fire': {
    title: 'You don’t have to hit.',
    fact: 'You could hit here, but every good move does something else.',
    hint: 'Hitting isn’t the best idea here.',
  },
  'pair up': {
    title: 'Make a pair.',
    fact: 'Every good move here makes a new pair near your home, where the computer can’t land.',
    hint: 'You can make a new pair near your home.',
  },
  'stay safe': {
    title: 'Stay safe.',
    fact: 'Every good move here leaves no checker alone where it could be hit.',
    hint: 'You can move without leaving a checker alone.',
  },
  'be bold': {
    title: 'Take the risk.',
    fact: 'You could play it safe here, but every good move leaves a checker alone.',
    hint: 'Playing it safe isn’t the best idea here.',
  },
  run: {
    title: 'Get out.',
    fact: 'Every good move here gets a checker out of the computer’s home.',
    hint: 'Look at your checkers in the computer’s home.',
  },
  wait: {
    title: 'Stay put.',
    fact: 'You could leave the computer’s home here, but every good move waits.',
    hint: 'Your checkers in the computer’s home can wait.',
  },
  'take off': {
    title: 'Take checkers off.',
    fact: 'Every good move here takes at least one off.',
    hint: 'You can take a checker off.',
  },
  'come home': {
    title: 'Bring them home.',
    fact: 'Every good move here brings a checker into your home.',
    hint: 'You can bring a checker home.',
  },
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

/** A sentence, given its subject. */
type Sentence = (subject: string) => string;

/** Something that the best move does and mine doesn't. */
interface Reason {
  readonly applies: boolean;
  /** Whether it is about the checkers marked "!". */
  readonly isRisk?: boolean;
  readonly says: Sentence;
  readonly hint: string;
}

interface BoardComparison {
  readonly best: Outcome;
  readonly mine: Outcome;
  /** Whether the sides still have to pass each other after my move or the best one. */
  readonly hasContact: boolean;
}

function describeBoards(comparison: BoardComparison): Sentence[] {
  const reason = findReason(comparison);
  return [
    ...(reason ? [reason.says] : []),
    ...(isRiskier(comparison) ? [(it: string) => `${it} is easier to hit, at the checkers marked !, but worth the risk here.`] : []),
  ];
}

function isRiskier({ best, mine }: BoardComparison): boolean {
  return best.risk - mine.risk >= config.feedback.explainMinRisk;
}

/** The first thing in this list that the best move does better. */
function findReason({ best, mine, hasContact }: BoardComparison): Reason | undefined {
  const reasons: readonly Reason[] = [
    {
      applies: best.hits > mine.hits,
      says: (it) => `${it} hits a computer checker, which has to start all over.`,
      hint: mine.hits > 0 ? 'You can hit more than one checker.' : 'You can hit a checker here.',
    },
    {
      applies: mine.risk - best.risk >= config.feedback.explainMinRisk,
      isRisk: true,
      says: (it) =>
        best.risk === 0
          ? `${it} is safe from hits. After yours, the computer can hit a checker marked ! on ${percent(mine.risk)} of its rolls.`
          : `${it} is safer: the computer can hit a checker marked ! on ${percent(best.risk)} of its rolls, not ${percent(mine.risk)}.`,
      hint: 'You can leave your checkers safer than that.',
    },
    {
      applies: best.off > mine.off,
      says: (it) => `${it} takes more of your checkers off.`,
      hint: 'You can take more checkers off.',
    },
    {
      applies: hasContact && best.wall > mine.wall && best.wall >= config.feedback.explainMinWall,
      says: (it) => `${it} builds a longer wall of pairs, and the computer can’t land on pairs.`,
      hint: 'You can build a longer wall of pairs.',
    },
    {
      applies: hasContact && best.homePairs > mine.homePairs,
      says: (it) => `${it} guards one more spot near your home with a pair, where the computer can’t land.`,
      hint: 'You can guard one more spot near your home with a pair.',
    },
    {
      applies: hasContact && best.farBack < mine.farBack,
      says: (it) => `${it} gets a checker out of the computer’s home, before it’s trapped there.`,
      hint: 'Look at your checkers in the computer’s home.',
    },
    {
      applies: !hasContact && best.outside < mine.outside,
      says: (it) => `${it} brings more checkers home.`,
      hint: 'You can bring more checkers home.',
    },
  ];
  return reasons.find(({ applies }) => applies);
}

/** What can be seen on the board after a play. */
interface Outcome {
  readonly hits: number;
  /** How likely the computer is to be able to hit with its next roll. */
  readonly risk: number;
  /** The points where it could hit. */
  readonly atRisk: () => readonly number[];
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
  const checkersWhere = (isIncluded: (point: number) => boolean) =>
    points.filter(isIncluded).reduce((total, point) => total + after.count(side, point), 0);
  return {
    hits: after.count(opponent, BAR) - before.count(opponent, BAR),
    risk: hitChance(after, opponent),
    atRisk: () => pointsAtRisk(after, side),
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

interface Difference {
  readonly text: string;
  readonly isGain: boolean;
  readonly size: number;
}

/** The biggest gain in the engine's numbers, and what it costs if that is the next biggest change. */
function describeOutlook(best: Evaluation, played: Evaluation): Sentence {
  const differences = [
    difference(best.win - played.win, 'wins # more', 'wins # fewer'),
    difference(best.winGammon - played.winGammon, 'gets # more double wins', 'gets # fewer double wins'),
    difference(played.loseGammon - best.loseGammon, 'avoids # double losses', 'takes # more double losses'),
    difference(best.winBackgammon - played.winBackgammon, 'gets # more triple wins', 'gets # fewer triple wins'),
    difference(played.loseBackgammon - best.loseBackgammon, 'avoids # triple losses', 'takes # more triple losses'),
  ]
    .filter(({ size }) => size >= config.feedback.explainMinChange)
    .sort((a, b) => b.size - a.size);
  const gain = differences.find(({ isGain }) => isGain);
  if (!gain) return (it) => `${it} works out a little better overall.`;
  const second = differences.find((each) => each !== gain);
  const cost = second && !second.isGain ? `, but ${second.text}` : '';
  return (it) => `In 100 games, ${it.toLowerCase()} ${gain.text}${cost}.`;
}

/** Words a change in a chance as a number of games out of 100, which replaces the "#". */
function difference(change: number, gain: string, cost: string): Difference {
  const size = Math.round(Math.abs(change) * 1000) / 1000;
  const games = Math.round(size * 100);
  const text = (change > 0 ? gain : cost).replace('#', String(games));
  return { text: games === 1 ? text.replace(/(win|loss)(e?s)$/, '$1') : text, isGain: change > 0, size };
}

function percent(chance: number): string {
  return `${Math.round(chance * 100)}%`;
}
