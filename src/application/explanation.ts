import { config } from '../config';
import { BAR, type Board, HOME_TOP, OFF, opposite, type Step } from '../domain/board';
import { hitChance } from '../domain/hit-chance';
import { checkerMoves, Play } from '../domain/play';
import { Position } from '../domain/position';
import { opponentOf, type Side } from '../domain/side';
import type { Evaluation } from './engine';
import { isMistake } from './mistake-analyzer';
import type { GradedPlay } from './records';

/**
 * Says in everyday words how the best move differs from mine, in up to three short
 * sentences: what it does on the board, whether it takes more risk, and what that is
 * worth. The first two are facts about the two boards, and the last comes from the engine.
 */
export function explain(graded: GradedPlay): string {
  const { played, best, loss } = graded;
  if (loss === 0) return 'You found the best move.';
  const sentences = [
    ...describeBoards(compareBoards(graded)),
    describeOutlook(best.evaluation, played.evaluation),
  ];
  const [first = '', ...rest] = sentences.map((says, index) => says(index === 0 ? 'The best move' : 'It'));
  return [...(isMistake(loss) ? [] : ['Almost as good as the best move.']), first, ...rest].join(' ');
}

/**
 * Points at what the best move does, without giving the move away. It is the
 * same fact that the explanation opens with.
 */
export function hintFor(graded: GradedPlay): string {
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
    ...(isRiskier(comparison) ? [(it: string) => `${it} is easier to hit, but worth the risk here.`] : []),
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
      says: (it) =>
        best.risk === 0
          ? `${it} is safe from hits. After yours, the computer can hit you on ${percent(mine.risk)} of its rolls.`
          : `${it} is safer: the computer can hit you on ${percent(best.risk)} of its rolls, not ${percent(mine.risk)}.`,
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
