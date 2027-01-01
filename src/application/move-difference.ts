import { BAR, type Board, OFF, type Step } from '../domain/board';
import type { Dice } from '../domain/dice';
import { Play, stepsByChecker } from '../domain/play';
import { opponentOf, type Side } from '../domain/side';

export interface MoveDifference {
  /** What my move and the best one have in common. */
  readonly shared: readonly Step[];
  /** What only my move does. */
  readonly played: readonly Step[];
  /** What only the best move does. */
  readonly best: readonly Step[];
}

/**
 * Splits two plays into what they share and what each does on its own. A step is shared only if the same
 * checker takes it. A checker that used both dice may have gone by either stop, so the one with more in
 * common counts.
 */
export function differenceOf(board: Board, side: Side, played: readonly Step[], best: readonly Step[]): MoveDifference {
  const differences = routesOf(board, side, played).flatMap((mine) =>
    routesOf(board, side, best).map((theirs) => split(mine, theirs)),
  );
  return differences.reduce((most, each) => (each.shared.length > most.shared.length ? each : most));
}

/** The die that the shared step took, if it was one of two different dice and it's clear which. */
export function sharedDie({ shared, played }: MoveDifference, dice: Dice): number | null {
  const [step] = shared;
  const [other] = played;
  if (dice.isDouble || shared.length !== 1 || !step || !other) return null;
  if (step.to !== OFF) return step.from - step.to;
  if (other.to !== OFF) return other.from - other.to === dice.high ? dice.low : dice.high;
  return null;
}

function split(played: readonly Step[], best: readonly Step[]): MoveDifference {
  const left = [...keyed(best)];
  const shared: Step[] = [];
  const mine: Step[] = [];
  for (const { key, step } of keyed(played)) {
    const match = left.findIndex((each) => each.key === key);
    if (match >= 0) left.splice(match, 1);
    (match >= 0 ? shared : mine).push(step);
  }
  return { shared, played: mine, best: left.map(({ step }) => step) };
}

/** Names each step by where its checker came from at first, and where the step leads. */
function keyed(steps: readonly Step[]): { key: string; step: Step }[] {
  return stepsByChecker(steps).flatMap((taken) =>
    taken.map((step) => ({ key: `${taken[0]?.from ?? OFF} ${step.from} ${step.to}`, step })),
  );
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
