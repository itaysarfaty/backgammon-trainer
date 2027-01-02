import { MY_SIDE } from '../application/players';
import { config } from '../config';
import type { Dice } from '../domain/dice';
import type { GameResult } from '../domain/game';

/** All wording that depends on data, in one place. */

export function formatRoll({ high, low, isDouble }: Dice): string {
  return isDouble ? `double ${high}` : `${high} and ${low}`;
}

/** Names the dice that a move takes. With a double there are up to four. */
export function nameDice(dice: readonly number[]): string {
  if (dice.length === 1) return `the ${dice.join()}`;
  return new Set(dice).size > 1 ? 'both dice' : `${dice.length} moves`;
}

/** Names a loss in words, so that the number isn't needed to understand it. */
export function gradeName(loss: number): string {
  const { mistakeLoss, interruptLoss, bigMistakeLoss } = config.feedback;
  if (loss === 0) return 'Best move';
  if (loss < mistakeLoss) return 'Good move';
  if (loss < interruptLoss) return 'Small mistake';
  return loss < bigMistakeLoss ? 'Mistake' : 'Big mistake';
}

/** When the first try was wrong and the second wasn't. */
export const RIGHT_SECOND_TRY = 'Right on the second try';

export function formatResult({ winner, kind }: GameResult): { title: string; detail: string } {
  const isMine = winner === MY_SIDE;
  const loser = isMine ? 'It' : 'You';
  return {
    title: isMine ? 'You won' : 'The computer won',
    detail: {
      single: isMine ? 'All your checkers are off the board.' : 'All its checkers are off the board.',
      gammon: `${loser} took none off, so this counts double.`,
      backgammon: `${loser} had one far behind, so this counts triple.`,
    }[kind],
  };
}

export function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}
