import { opponentOf, type Side, SIDES } from './side';

export const OFF = 0;
export const BAR = 25;
export const CHECKERS_PER_SIDE = 15;
/** A side's home board is its points from 1 up to here. */
export const HOME_TOP = 6;

/** The same point, in the other side's numbering. */
export function opposite(point: number): number {
  return BAR - point;
}

/** One checker moved by one die, in the mover's own point numbers. */
export interface Step {
  readonly from: number;
  readonly to: number;
}

/** Checkers by point, in that side's own numbering. Checkers left out are off the board. */
export type PointCounts = Readonly<Record<number, number>>;

/** Per side, the count at index 0 (off), 1 to 24 (points) and 25 (bar). */
export interface BoardData {
  readonly white: readonly number[];
  readonly black: readonly number[];
}

const STARTING_POINTS: PointCounts = { 6: 5, 8: 3, 13: 5, 24: 2 };

/**
 * An immutable board. Each side numbers the points from its own view: both
 * sides move from 24 down to 1, and one side's point p is the other's 25 - p.
 */
export class Board {
  private constructor(private readonly checkers: BoardData) {}

  static initial(): Board {
    return Board.of(STARTING_POINTS, STARTING_POINTS);
  }

  static of(white: PointCounts, black: PointCounts): Board {
    return Board.fromData({ white: toCounts(white), black: toCounts(black) });
  }

  static fromData(data: BoardData): Board {
    for (const counts of SIDES.map((side) => data[side])) {
      const isValid =
        counts.length === BAR + 1 &&
        counts.every((count) => Number.isInteger(count) && count >= 0) &&
        sum(counts) === CHECKERS_PER_SIDE;
      if (!isValid) throw new Error('A side must have exactly 15 checkers');
    }
    for (let point = 1; point < BAR; point++) {
      if (data.white[point] && data.black[opposite(point)]) {
        throw new Error(`Both sides occupy white's ${point} point`);
      }
    }
    return new Board({ white: [...data.white], black: [...data.black] });
  }

  /** The board that a side sees as this key, given as its two halves. */
  static fromKey(mine: string, theirs: string, side: Side): Board {
    return side === 'white' ? Board.of(pointsOf(mine), pointsOf(theirs)) : Board.of(pointsOf(theirs), pointsOf(mine));
  }

  toData(): BoardData {
    return this.checkers;
  }

  count(side: Side, point: number): number {
    return this.checkers[side][point] ?? 0;
  }

  /** Whether the side has made this point, so that the other side can't land there. */
  holds(side: Side, point: number): boolean {
    return this.count(side, point) >= 2;
  }

  /** Points and bar where the side has checkers, highest first. */
  occupiedPoints(side: Side): number[] {
    const points: number[] = [];
    for (let point = BAR; point > OFF; point--) {
      if (this.count(side, point) > 0) points.push(point);
    }
    return points;
  }

  /** The point of the side's rearmost checker, or 0 when all are off. */
  rearmost(side: Side): number {
    return this.occupiedPoints(side)[0] ?? OFF;
  }

  pipCount(side: Side): number {
    return this.occupiedPoints(side).reduce((pips, point) => pips + point * this.count(side, point), 0);
  }

  isFinished(side: Side): boolean {
    return this.count(side, OFF) === CHECKERS_PER_SIDE;
  }

  allHome(side: Side): boolean {
    return this.rearmost(side) <= HOME_TOP;
  }

  /** Whether the sides still have to pass each other. */
  hasContact(): boolean {
    return this.rearmost('white') + this.rearmost('black') > BAR;
  }

  /** Whether the rules let the side move a checker from this point with this die. */
  canStep(side: Side, from: number, die: number): boolean {
    if (this.count(side, from) === 0) return false;
    if (from !== BAR && this.count(side, BAR) > 0) return false;
    const to = from - die;
    if (to > OFF) return !this.holds(opponentOf(side), opposite(to));
    return this.allHome(side) && (to === OFF || from === this.rearmost(side));
  }

  /** Moves one checker, hitting a lone opposing checker on the destination. */
  step(side: Side, { from, to }: Step): Board {
    const mine = [...this.checkers[side]];
    const theirs = [...this.checkers[opponentOf(side)]];
    if (!mine[from] || to >= from || from <= OFF) throw new Error(`No checker can move ${from}/${to}`);
    mine[from]--;
    mine[to] = (mine[to] ?? 0) + 1;
    if (to !== OFF) {
      const defenders = theirs[opposite(to)] ?? 0;
      if (defenders > 1) throw new Error(`Point ${to} is blocked`);
      if (defenders === 1) {
        theirs[opposite(to)] = 0;
        theirs[BAR] = (theirs[BAR] ?? 0) + 1;
      }
    }
    return new Board(side === 'white' ? { white: mine, black: theirs } : { white: theirs, black: mine });
  }

  hits(side: Side, to: number): boolean {
    return to !== OFF && this.count(opponentOf(side), opposite(to)) === 1;
  }

  equals(other: Board): boolean {
    return this.key('white') === other.key('white');
  }

  /** Identifies the board as the given side sees it. */
  key(side: Side): string {
    return `${digits(this.checkers[side])}:${digits(this.checkers[opponentOf(side)])}`;
  }
}

const DIGITS = '0123456789abcdef';

/** One digit for each point and the bar. */
function digits(counts: readonly number[]): string {
  let text = '';
  for (let point = 1; point <= BAR; point++) text += DIGITS[counts[point] ?? 0] ?? '';
  return text;
}

/** Undoes digits(). */
function pointsOf(text: string): PointCounts {
  return Object.fromEntries(Array.from(text, (digit, index) => [index + 1, DIGITS.indexOf(digit)]));
}

function toCounts(points: PointCounts): number[] {
  const counts = Array.from({ length: BAR + 1 }, (_, point) => points[point] ?? 0);
  counts[OFF] = CHECKERS_PER_SIDE - sum(counts.slice(1));
  return counts;
}

function sum(numbers: readonly number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}
