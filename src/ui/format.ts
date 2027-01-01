import type { GameResult } from '../domain/game';
import { MY_SIDE } from '../application/game-session';

export function formatLoss(loss: number): string {
  return loss.toFixed(3);
}

export function formatEquity(equity: number): string {
  return `${equity > 0 ? '+' : ''}${equity.toFixed(3)}`;
}

export function formatPercent(probability: number): string {
  return `${(probability * 100).toFixed(1)}%`;
}

export function formatResult({ winner, kind }: GameResult): string {
  const who = winner === MY_SIDE ? 'You won' : 'The engine won';
  return kind === 'single' ? `${who} a single game.` : `${who} a ${kind}.`;
}

export function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}
