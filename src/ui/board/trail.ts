import { OFF, opposite } from '../../domain/board';
import type { Turn } from '../../domain/game';

/** Where the computer's checkers left and landed, in my point numbers. A point is listed once per checker. */
export interface Trail {
  readonly left: readonly number[];
  readonly landed: readonly number[];
}

export const NO_TRAIL: Trail = { left: [], landed: [] };

export function trailOf({ steps }: Turn): Trail {
  const landed = steps.map(({ to }) => to);
  const left: number[] = [];
  for (const { from } of steps) {
    // A stop on the way is neither a start nor an end.
    const stop = landed.indexOf(from);
    if (stop >= 0) landed.splice(stop, 1);
    else left.push(from);
  }
  return { left: left.map(opposite), landed: landed.filter((to) => to !== OFF).map(opposite) };
}
