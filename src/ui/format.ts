import { MY_SIDE } from '../application/players';
import type { DrillSource } from '../application/records';
import { config } from '../config';
import type { Dice } from '../domain/dice';
import type { GameResult } from '../domain/game';
import type { Theme } from '../domain/theme';

/** All wording that depends on data, in one place. */

/** Both sides can be in any of these roles, so the names don't assume that it's me. */
export const THEME_NAME: Record<Theme, string> = {
  opening: 'Starting out',
  race: 'Racing home',
  bearoff: 'Taking checkers off',
  blitz: 'Attacking',
  priming: 'Building a wall',
  holding: 'Waiting for a chance',
  'back game': 'Coming from behind',
  other: 'A bit of everything',
};

export const SOURCE_TEXT: Record<DrillSource, string> = {
  mistake: 'From one of your games',
  opening: 'The first move of a game',
  variation: 'Like a mistake you made',
  starter: 'From a practice game',
};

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

export function formatResult({ winner, kind }: GameResult): { title: string; detail: string } {
  const isMine = winner === MY_SIDE;
  const nobodyOff = isMine ? 'The computer hadn’t taken any checkers off yet' : 'You hadn’t taken any checkers off yet';
  return {
    title: isMine ? 'You won' : 'The computer won',
    detail: {
      single: isMine ? 'All your checkers are off the board.' : 'All its checkers are off the board.',
      gammon: `${nobodyOff}, so this game counts double.`,
      backgammon: `${nobodyOff} and still had one far behind, so this game counts triple.`,
    }[kind],
  };
}

export function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}
