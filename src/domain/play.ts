import { BAR, type Board, OFF, type Step } from './board';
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

// Standard notation, such as "13/7*/5" or "6/5(2)".
export function formatPlay(board: Board, side: Side, steps: readonly Step[]): string {
  const hitting = new Set<Step>();
  let current = board;
  for (const step of steps) {
    if (current.hits(side, step.to)) hitting.add(step);
    current = current.step(side, step);
  }
  const moves = stepsByChecker(steps).map((taken) => {
    const from = taken[0]?.from ?? OFF;
    const to = taken.at(-1)?.to ?? OFF;
    // A stop on the way is named only when it hits.
    const stops = taken.filter((step) => step === taken.at(-1) || hitting.has(step));
    const path = [pointName(from), ...stops.map((step) => pointName(step.to) + (hitting.has(step) ? '*' : ''))].join('/');
    return { path, from, to };
  });

  const groups = new Map<string, { path: string; count: number }>();
  for (const { path } of moves.sort((a, b) => b.from - a.from || b.to - a.to)) {
    // Only the first checker to arrive hits, but "6/2*(2)" covers both.
    const route = path.replaceAll('*', '');
    const group = groups.get(route);
    groups.set(route, { path: group?.path ?? path, count: (group?.count ?? 0) + 1 });
  }
  return [...groups.values()].map(({ path, count }) => (count > 1 ? `${path}(${count})` : path)).join(' ');
}

function pointName(point: number): string {
  if (point === BAR) return 'bar';
  return point === OFF ? 'off' : String(point);
}
