import { BAR, OFF } from '../../domain/board';

/** The board's drawing, in SVG units. I move from the top right around to the bottom right. */
export const COLUMN = 30;
export const CHECKER_RADIUS = 14;
export const LABEL_HEIGHT = 16;
export const HALF_HEIGHT = 166;
export const WIDTH = COLUMN * 13;
export const HEIGHT = 2 * (HALF_HEIGHT + LABEL_HEIGHT);
export const MAX_STACK = 5;

const BAR_COLUMN = 6;

export interface Spot {
  readonly x: number;
  readonly isTop: boolean;
}

/** Where one of my points is drawn. */
export function spotOf(point: number): Spot {
  const isTop = point > 12;
  const fromLeft = isTop ? point - 13 : 12 - point;
  const column = fromLeft >= BAR_COLUMN ? fromLeft + 1 : fromLeft;
  return { x: (column + 0.5) * COLUMN, isTop };
}

/** My checkers on the bar wait in the lower half, and the engine's in the upper half. */
export function barSpot(isMine: boolean): Spot {
  return { x: (BAR_COLUMN + 0.5) * COLUMN, isTop: !isMine };
}

/** The point drawn here, or null beside the board and at the computer's end of the bar. */
export function pointAt({ x, y }: { readonly x: number; readonly y: number }): number | null {
  if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return null;
  const column = Math.floor(x / COLUMN);
  const isTop = y < HEIGHT / 2;
  if (column === BAR_COLUMN) return isTop ? null : BAR;
  const fromLeft = column > BAR_COLUMN ? column - 1 : column;
  return isTop ? 13 + fromLeft : 12 - fromLeft;
}

/** The height of the nth checker of a stack, counted from the edge. */
export function checkerY(isTop: boolean, index: number): number {
  const fromEdge = LABEL_HEIGHT + CHECKER_RADIUS + 1 + Math.min(index, MAX_STACK - 1) * CHECKER_RADIUS * 2;
  return isTop ? fromEdge : HEIGHT - fromEdge;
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
