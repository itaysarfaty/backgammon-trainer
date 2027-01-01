import { type Board, OFF, type Step } from './board';
import type { Side } from './side';

/** A complete turn: the steps taken and the board they lead to. */
export class Play {
  private constructor(
    readonly steps: readonly Step[],
    readonly result: Board,
  ) {}

  static from(board: Board, side: Side, steps: readonly Step[]): Play {
    return new Play(
      steps,
      steps.reduce((current, step) => current.step(side, step), board),
    );
  }

  /** Plays are equal when they end on the same board, however they got there. */
  equals(other: Play): boolean {
    return this.result.equals(other.result);
  }
}

/** The steps of a turn, grouped by the checker that took them. */
export function stepsByChecker(steps: readonly Step[]): Step[][] {
  const checkers: Step[][] = [];
  for (const step of steps) {
    const same = checkers.find((taken) => taken.at(-1)?.to === step.from);
    if (same) same.push(step);
    else checkers.push([step]);
  }
  return checkers;
}

/** Where each checker that moved started and ended, without the stops on its way. */
export function checkerMoves(steps: readonly Step[]): Step[] {
  return stepsByChecker(steps).map((taken) => ({
    from: taken[0]?.from ?? OFF,
    to: taken.at(-1)?.to ?? OFF,
  }));
}
