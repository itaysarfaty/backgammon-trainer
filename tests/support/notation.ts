import { BAR, type Board, OFF, type Step } from '../../src/domain/board';
import { stepsByChecker } from '../../src/domain/play';
import type { Side } from '../../src/domain/side';

// Standard notation, such as "13/7*/5" or "6/5(2)". Only the tests use it. The app never shows it.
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
