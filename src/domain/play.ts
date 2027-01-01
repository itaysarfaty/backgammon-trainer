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

// Standard notation, such as "13/7*/5" or "6/5(2)".
export function formatPlay(board: Board, side: Side, steps: readonly Step[]): string {
  const moves: { path: string; from: number; to: number; endsWithHit: boolean }[] = [];
  let current = board;
  for (const step of steps) {
    const hit = current.hits(side, step.to);
    const previous = moves.find((move) => move.to === step.from && move.to !== OFF);
    if (previous) {
      const origin = previous.endsWithHit ? previous.path : previous.path.replace(/\/[^/]*$/, '');
      previous.path = `${origin}/${pointName(step.to)}${hit ? '*' : ''}`;
      previous.to = step.to;
      previous.endsWithHit = hit;
    } else {
      const path = `${pointName(step.from)}/${pointName(step.to)}${hit ? '*' : ''}`;
      moves.push({ path, from: step.from, to: step.to, endsWithHit: hit });
    }
    current = current.step(side, step);
  }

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
