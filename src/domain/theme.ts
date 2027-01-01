import { BAR, Board, HOME_TOP, opposite } from './board';
import type { Position } from './position';
import { opponentOf, type Side, SIDES } from './side';

export const THEMES = [
  'opening',
  'race',
  'bearoff',
  'blitz',
  'priming',
  'holding',
  'back game',
  'other',
] as const;

export type Theme = (typeof THEMES)[number];

const OPENING_MAX_MOVED = 3;
const BACK_GAME_MIN_DEFICIT = 30;
const BLITZ_ZONE_TOP = 8;
const BLITZ_MIN_ATTACKERS = 10;
const PRIME_LENGTH = 4;
const PRIME_HIGHEST_POINT = 12;
const ENEMY_HOME_BOTTOM = opposite(HOME_TOP);
const HOLDING_ANCHORS = [18, 20, 21];

/**
 * Tags a position with the first rule that matches, in the order below. The
 * rules are simple on purpose; docs/themes.md describes them for the reader.
 */
export class ThemeClassifier {
  classify({ board, side }: Position): Theme {
    const sides = [side, opponentOf(side)];
    if (board.allHome(side)) return 'bearoff';
    if (!board.hasContact()) return 'race';
    if (sides.every((each) => checkersMoved(board, each) <= OPENING_MAX_MOVED)) return 'opening';
    if (sides.some((each) => playsBackGame(board, each))) return 'back game';
    if (sides.some((each) => isBlitzing(board, each))) return 'blitz';
    if (sides.some((each) => isPriming(board, each))) return 'priming';
    if (isHolding(board)) return 'holding';
    return 'other';
  }
}

/**
 * Whether the side to move is the one that attacks, builds the wall or waits, and not only the one that faces it.
 * In a theme without such roles it always is.
 */
export function hasLeadingRole(theme: Theme, { board, side }: Position): boolean {
  switch (theme) {
    case 'back game':
      return playsBackGame(board, side);
    case 'blitz':
      return isBlitzing(board, side);
    case 'priming':
      return isPriming(board, side);
    case 'holding':
      return HOLDING_ANCHORS.some((point) => board.holds(side, point));
    default:
      return true;
  }
}

const INITIAL = Board.initial();

/** How many checkers have left the side's starting points. */
function checkersMoved(board: Board, side: Side): number {
  return INITIAL.occupiedPoints(side)
    .map((point) => Math.max(0, INITIAL.count(side, point) - board.count(side, point)))
    .reduce((total, moved) => total + moved, 0);
}

/** Points the side has made in the other side's home board. */
function anchors(board: Board, side: Side): number[] {
  return board
    .occupiedPoints(side)
    .filter((point) => point >= ENEMY_HOME_BOTTOM && point < BAR && board.holds(side, point));
}

/** Two or more anchors while well behind in the race. */
function playsBackGame(board: Board, side: Side): boolean {
  const deficit = board.pipCount(side) - board.pipCount(opponentOf(side));
  return anchors(board, side).length >= 2 && deficit >= BACK_GAME_MIN_DEFICIT;
}

/** Many attackers near home against back checkers that have no anchor. */
function isBlitzing(board: Board, side: Side): boolean {
  const defender = opponentOf(side);
  const attackers = board
    .occupiedPoints(side)
    .filter((point) => point <= BLITZ_ZONE_TOP)
    .reduce((total, point) => total + board.count(side, point), 0);
  const hasTargets = board.rearmost(defender) >= ENEMY_HOME_BOTTOM;
  return attackers >= BLITZ_MIN_ATTACKERS && hasTargets && anchors(board, defender).length === 0;
}

/** Four or more made points in a row with an opposing checker behind them. */
function isPriming(board: Board, side: Side): boolean {
  let length = 0;
  for (let point = PRIME_HIGHEST_POINT; point >= 1; point--) {
    length = board.holds(side, point) ? length + 1 : 0;
    const enemyIsBehind = board.rearmost(opponentOf(side)) > opposite(point);
    if (length >= PRIME_LENGTH && enemyIsBehind) return true;
  }
  return false;
}

/** All back checkers on either side sit on advanced anchors, and at least one side has one. */
function isHolding(board: Board): boolean {
  const backPoints = SIDES.flatMap((side) =>
    board
      .occupiedPoints(side)
      .filter((point) => point >= Math.min(...HOLDING_ANCHORS))
      .map((point) => ({ point, isMade: board.holds(side, point) })),
  );
  return (
    backPoints.length > 0 && backPoints.every(({ point, isMade }) => isMade && HOLDING_ANCHORS.includes(point))
  );
}
