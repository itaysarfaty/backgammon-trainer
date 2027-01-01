import type { Habit } from '../application/habits';
import { MY_SIDE } from '../application/players';
import type { DrillSource } from '../application/records';
import { config } from '../config';
import type { Dice } from '../domain/dice';
import type { GameResult } from '../domain/game';
import type { Theme } from '../domain/theme';

/** All wording that depends on data, in one place. */

export const THEME_TEXT: Record<Theme, { readonly name: string; readonly meaning: string }> = {
  opening: { name: 'Starting out', meaning: 'The first few moves of a game' },
  race: { name: 'Racing home', meaning: 'Both sides have passed each other, so nobody can be hit' },
  bearoff: { name: 'Taking checkers off', meaning: 'All your checkers are home' },
  blitz: { name: 'Attacking', meaning: 'Hitting lone checkers before they find a safe spot' },
  priming: { name: 'Building a wall', meaning: 'Pairs in a row that checkers can’t get past' },
  holding: { name: 'Waiting for a chance', meaning: 'Sitting safely until the other side leaves a lone checker' },
  'back game': { name: 'Coming from behind', meaning: 'Far behind, and hoping for a late hit' },
  other: { name: 'Everything else', meaning: 'Positions that mix several of these' },
};

/** Each fits after "Next:" and "You’re getting better at". */
export const HABIT_TEXT: Record<Habit, string> = {
  hitting: 'choosing when to hit',
  safety: 'choosing when to play it safe',
  pairs: 'making pairs',
  leaving: 'choosing when to leave the computer’s home',
  finishing: 'getting your checkers home and off',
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

export function formatPoints(points: number): string {
  return points.toFixed(2);
}

export function formatEquity(equity: number): string {
  return `${equity > 0 ? '+' : ''}${equity.toFixed(3)}`;
}

export function formatPercent(probability: number): string {
  return `${(probability * 100).toFixed(1)}%`;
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
