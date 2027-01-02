import { BAR, OFF } from '../../domain/board';

/** The board's drawing, in SVG units. Its height follows the screen. I move from the top right around to the bottom right. */
export const COLUMN = 30;
export const CHECKER_RADIUS = 14;
export const LABEL_HEIGHT = 16;
export const WIDTH = COLUMN * 13;

const MIN_HEIGHT = 364;
/** A taller board would only move the two sides apart. */
const MAX_HEIGHT = 520;
/** Kept free of stacks on each side of the middle, for the dice. */
const MIDDLE = 20;

const BAR_COLUMN = 6;
/** How far from the middle of a point a touch still counts for it: up to the far side of its neighbor. */
const REACH = 1.5 * COLUMN;
/** A touch this close to halfway between two points could mean either. */
const UNDECIDED = 3;
/** How many captured checkers of a side are drawn, which leaves room for the word beside them. The rest are a number. */
const MAX_CAPTURED = 3;

/** A place on the drawing. */
export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface Spot {
  readonly x: number;
  readonly isTop: boolean;
  /** Stacks there grow from the middle of the board, not from its edge. */
  readonly isBar?: boolean;
}

/** Where one of my points is drawn. */
export function spotOf(point: number): Spot {
  const isTop = point > 12;
  const fromLeft = isTop ? point - 13 : 12 - point;
  const column = fromLeft >= BAR_COLUMN ? fromLeft + 1 : fromLeft;
  return { x: (column + 0.5) * COLUMN, isTop };
}

/**
 * Captured checkers wait in the middle of the ridge, on the side of the quarter where they have to come back in:
 * mine in the upper half, and the engine's in the lower half.
 */
export function barSpot(isMine: boolean): Spot {
  return { x: (BAR_COLUMN + 0.5) * COLUMN, isTop: isMine, isBar: true };
}

/** Everything that depends on how tall the board is. */
export class BoardLayout {
  readonly middle: number;
  /** How many checkers of a stack are drawn. The rest are a number. */
  readonly maxStack: number;

  constructor(readonly height: number) {
    this.middle = height / 2;
    this.maxStack = Math.floor((this.middle - LABEL_HEIGHT - 1 - MIDDLE) / (2 * CHECKER_RADIUS));
  }

  /** The tallest board that fills a space this large, in any unit. */
  static filling(width: number, height: number): BoardLayout {
    const fitting = width > 0 ? (WIDTH * height) / width : MIN_HEIGHT;
    return new BoardLayout(Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, fitting))));
  }

  /** The point drawn here, or null beside the board. */
  pointAt({ x, y }: Place): number | null {
    if (x < 0 || x >= WIDTH || y < 0 || y >= this.height) return null;
    const column = Math.floor(x / COLUMN);
    const isTop = y < this.middle;
    if (column === BAR_COLUMN) return BAR;
    const fromLeft = column > BAR_COLUMN ? column - 1 : column;
    return isTop ? 13 + fromLeft : 12 - fromLeft;
  }

  /**
   * The usable point that a touch here means. Columns are narrower than a fingertip on a phone, so beside a usable
   * point it counts for the nearest one. Null if none is near, or if two are equally near.
   */
  nearest(place: Place, usable: readonly number[]): number | null {
    const exact = this.pointAt(place);
    if (exact !== null && usable.includes(exact)) return exact;
    if (place.y < -COLUMN || place.y > this.height + COLUMN) return null;
    const isTop = place.y < this.middle;
    const [first, second] = usable
      .filter((point) => point !== OFF && (point === BAR || spotOf(point).isTop === isTop))
      .map((point) => ({ point, away: Math.abs(place.x - (point === BAR ? barSpot(true) : spotOf(point)).x) }))
      .filter(({ away }) => away <= REACH)
      .sort((a, b) => a.away - b.away);
    if (!first || (second && second.away - first.away < 2 * UNDECIDED)) return null;
    return first.point;
  }

  /** How many checkers are drawn at a spot. */
  maxShown({ isBar = false }: Spot): number {
    return isBar ? MAX_CAPTURED : this.maxStack;
  }

  /** The height of the nth checker of a stack, counted from the edge, or from the middle on the bar. */
  checkerY(spot: Spot, index: number): number {
    const { isTop, isBar = false } = spot;
    const inStack = CHECKER_RADIUS + 1 + Math.min(index, this.maxShown(spot) - 1) * CHECKER_RADIUS * 2;
    if (isBar) return this.middle + (isTop ? -1 : 1) * inStack;
    const fromEdge = LABEL_HEIGHT + inStack;
    return isTop ? fromEdge : this.height - fromEdge;
  }
}
