import { type Board, OFF, type Step } from './board';
import type { Dice } from './dice';
import { Play } from './play';
import type { Side } from './side';

export interface LegalStep extends Step {
  readonly die: number;
}

/**
 * The single steps that may be taken next with the remaining dice. A step is
 * legal only if the turn can still use as many dice as possible and, when only
 * one of two different dice can be used, only if it uses the higher one.
 */
export function legalSteps(board: Board, side: Side, remaining: readonly number[]): LegalStep[] {
  const candidates = possibleSteps(board, side, remaining).map((step) => ({
    step,
    usable: 1 + usableDice(board.step(side, step), side, without(remaining, step.die)),
  }));
  const most = Math.max(0, ...candidates.map(({ usable }) => usable));
  const longest = candidates.filter(({ usable }) => usable === most).map(({ step }) => step);
  if (most !== 1) return longest;
  const highestDie = Math.max(...longest.map(({ die }) => die));
  return longest.filter(({ die }) => die === highestDie);
}

/** Every legal complete play, one for each distinct final board. */
export function legalPlays(board: Board, side: Side, dice: Dice): Play[] {
  const plays = new Map<string, Play>();
  const visited = new Set<string>();

  const explore = (current: Board, remaining: readonly number[], steps: readonly Step[]): void => {
    const state = `${current.key(side)}:${remaining.join('')}`;
    if (visited.has(state)) return;
    visited.add(state);

    const next = legalSteps(current, side, remaining);
    if (next.length === 0) {
      if (steps.length > 0) plays.set(current.key(side), Play.from(board, side, steps));
      return;
    }
    for (const { from, to, die } of next) {
      explore(current.step(side, { from, to }), without(remaining, die), [...steps, { from, to }]);
    }
  };

  explore(board, dice.pips, []);
  return [...plays.values()];
}

export function without(dice: readonly number[], die: number): number[] {
  const index = dice.indexOf(die);
  return dice.filter((_, i) => i !== index);
}

/** Steps allowed by the board alone, before the rules on using both dice. */
function possibleSteps(board: Board, side: Side, remaining: readonly number[]): LegalStep[] {
  const points = board.occupiedPoints(side);
  return [...new Set(remaining)].flatMap((die) =>
    points
      .filter((from) => board.canStep(side, from, die))
      .map((from) => ({ from, to: Math.max(OFF, from - die), die })),
  );
}

/** The largest number of the remaining dice that can be used. */
function usableDice(board: Board, side: Side, remaining: readonly number[]): number {
  let most = 0;
  for (const step of possibleSteps(board, side, remaining)) {
    most = Math.max(most, 1 + usableDice(board.step(side, step), side, without(remaining, step.die)));
    if (most === remaining.length) break;
  }
  return most;
}
