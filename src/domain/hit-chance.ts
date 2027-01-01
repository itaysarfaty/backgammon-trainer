import { BAR, type Board, opposite } from './board';
import { Dice } from './dice';
import { legalPlays } from './legal-plays';
import { opponentOf, type Side } from './side';

const ROLLS = 36;

export interface HitThreat {
  /** How likely the side is to be able to hit with its next roll. */
  readonly chance: number;
  /** Where the checkers stand that it can hit, in the opponent's numbering. */
  readonly points: readonly number[];
}

/** What the side can hit with its next roll. */
export function hitThreat(board: Board, side: Side): HitThreat {
  if (!board.hasContact()) return { chance: 0, points: [] };
  const opponent = opponentOf(side);
  const waiting = board.count(opponent, BAR);
  const points = new Set<number>();
  let rolls = 0;
  for (const dice of Dice.all()) {
    const hitting = legalPlays(board, side, dice).filter(({ result }) => result.count(opponent, BAR) > waiting);
    if (hitting.length > 0) rolls += dice.isDouble ? 1 : 2;
    for (const { steps } of hitting) {
      let current = board;
      for (const step of steps) {
        if (current.hits(side, step.to)) points.add(opposite(step.to));
        current = current.step(side, step);
      }
    }
  }
  return { chance: rolls / ROLLS, points: [...points].sort((a, b) => b - a) };
}
