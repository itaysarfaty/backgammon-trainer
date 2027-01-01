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
/** How many captured checkers of a side are drawn, which leaves room for the word beside them. The rest are a number. */
const MAX_CAPTURED = 3;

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
  pointAt({ x, y }: { readonly x: number; readonly y: number }): number | null {
    if (x < 0 || x >= WIDTH || y < 0 || y >= this.height) return null;
    const column = Math.floor(x / COLUMN);
    const isTop = y < this.middle;
    if (column === BAR_COLUMN) return BAR;
    const fromLeft = column > BAR_COLUMN ? column - 1 : column;
    return isTop ? 13 + fromLeft : 12 - fromLeft;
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

/**
 * Columns are narrow on a phone, so a tap just beside a usable point counts for
 * it, unless the points on both sides are usable.
 */
export function resolveTap(point: number, usable: readonly number[]): number | null {
  if (usable.includes(point)) return point;
  if (point === BAR || point === OFF) return null;
  const quadrant = Math.ceil(point / 6);
  const neighbors = [point - 1, point + 1].filter(
    (neighbor) => usable.includes(neighbor) && Math.ceil(neighbor / 6) === quadrant,
  );
  return neighbors.length === 1 ? (neighbors[0] ?? null) : null;
}
