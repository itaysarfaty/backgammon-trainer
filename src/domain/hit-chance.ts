import { BAR, type Board } from './board';
import { Dice } from './dice';
import { legalPlays } from './legal-plays';
import { opponentOf, type Side } from './side';

const ROLLS = 36;

/** How likely the side is to be able to hit with its next roll. */
export function hitChance(board: Board, side: Side): number {
  if (!board.hasContact()) return 0;
  const opponent = opponentOf(side);
  const waiting = board.count(opponent, BAR);
  const hitting = Dice.all()
    .filter((dice) => legalPlays(board, side, dice).some(({ result }) => result.count(opponent, BAR) > waiting))
    .reduce((rolls, dice) => rolls + (dice.isDouble ? 1 : 2), 0);
  return hitting / ROLLS;
}

/** The side's points, in its own numbering, where a lone checker can be hit by some roll. */
export function pointsAtRisk(board: Board, side: Side): number[] {
  const lone = board.occupiedPoints(side).filter((point) => point < BAR && board.count(side, point) === 1);
  if (lone.length === 0 || !board.hasContact()) return [];
  const results = Dice.all().flatMap((dice) => legalPlays(board, opponentOf(side), dice).map(({ result }) => result));
  return lone.filter((point) => results.some((result) => result.count(side, point) === 0));
}
