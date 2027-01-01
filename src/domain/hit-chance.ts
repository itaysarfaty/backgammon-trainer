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
