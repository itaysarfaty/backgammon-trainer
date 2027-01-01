import { MY_SIDE } from '../application/players';
import type { DrillSource } from '../application/records';
import { config } from '../config';
import type { GameResult } from '../domain/game';
import type { Theme } from '../domain/theme';

/** All wording that depends on data, in one place. */

export const THEME_TEXT: Record<Theme, { readonly name: string; readonly meaning: string }> = {
  opening: { name: 'Opening', meaning: 'The first few moves' },
  race: { name: 'Race', meaning: 'Both sides have passed each other' },
  bearoff: { name: 'Bearing off', meaning: 'All your checkers are home' },
  blitz: { name: 'Blitz', meaning: 'Attacking checkers near home' },
  priming: { name: 'Priming', meaning: 'Blocking with a wall of points' },
  holding: { name: 'Holding game', meaning: 'Waiting on a safe point for a shot' },
  'back game': { name: 'Back game', meaning: 'Far behind, holding two points deep' },
  other: { name: 'Mixed positions', meaning: 'Anything that fits no other type' },
};

export const SOURCE_TEXT: Record<DrillSource, string> = {
  mistake: 'From your own game',
  opening: 'Opening roll',
  variation: 'Variation of your mistake',
};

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
  return {
    title: winner === MY_SIDE ? 'You won' : 'The computer won',
    detail: {
      single: 'A single game, worth 1 point.',
      gammon: 'A gammon, worth 2 points.',
      backgammon: 'A backgammon, worth 3 points.',
    }[kind],
  };
}

export function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}
