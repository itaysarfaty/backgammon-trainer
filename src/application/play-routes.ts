import { BAR, type Board, OFF, type Step } from '../domain/board';
import { Play } from '../domain/play';
import { opponentOf, type Side } from '../domain/side';

interface Plays {
  readonly played: readonly Step[];
  readonly best: readonly Step[];
}

/**
 * The steps of two plays, as alike as they can be told. A checker that used both dice may have gone by either
 * stop, and the one that the other play also uses makes them easier to compare.
 */
export function alignPlays(board: Board, side: Side, { played, best }: Plays): Plays {
  const pairs = routesOf(board, side, played).flatMap((mine) =>
    routesOf(board, side, best).map((theirs) => ({ played: mine, best: theirs })),
  );
  return pairs.reduce((closest, each) => (countShared(each) > countShared(closest) ? each : closest));
}

function countShared({ played, best }: Plays): number {
  return played.filter((mine) => best.some(({ from, to }) => from === mine.from && to === mine.to)).length;
}

/** The steps, and the same play with its two dice the other way around if that is as good. */
function routesOf(board: Board, side: Side, steps: readonly Step[]): (readonly Step[])[] {
  const [first, second] = steps;
  if (!first || !second || steps.length !== 2 || first.to !== second.from || second.to === OFF) return [steps];
  const stop = first.from - (second.from - second.to);
  const turned = [
    { from: first.from, to: stop },
    { from: stop, to: second.to },
  ];
  const isOpen = stop > OFF && stop < BAR && !board.holds(opponentOf(side), BAR - stop);
  return isOpen && Play.from(board, side, turned).equals(Play.from(board, side, steps)) ? [steps, turned] : [steps];
}
