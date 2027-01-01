import { OFF, opposite } from '../../domain/board';
import type { Turn } from '../../domain/game';
import { checkerMoves } from '../../domain/play';

/** Where the computer's checkers left and landed, in my point numbers. A point is listed once per checker. */
export interface Trail {
  readonly left: readonly number[];
  readonly landed: readonly number[];
}

export const NO_TRAIL: Trail = { left: [], landed: [] };

export function trailOf({ steps }: Turn): Trail {
  const moves = checkerMoves(steps);
  return {
    left: moves.map(({ from }) => opposite(from)),
    landed: moves.filter(({ to }) => to !== OFF).map(({ to }) => opposite(to)),
  };
}
