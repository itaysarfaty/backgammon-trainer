import { config } from '../config';
import type { Evaluation } from './engine';
import type { GradedPlay } from './records';

interface Difference {
  readonly text: string;
  readonly isGain: boolean;
  readonly size: number;
}

/**
 * Compares the best play with mine in one sentence, from engine numbers only,
 * such as "The best play has 4% more wins, but 9% more gammons lost."
 */
export function explain({ played, best, loss }: GradedPlay): string {
  if (loss === 0) return 'You found the best play.';
  const differences = compare(best.evaluation, played.evaluation);
  const gains = differences.filter(({ isGain }) => isGain).map(({ text }) => text);
  const costs = differences.filter(({ isGain }) => !isGain).map(({ text }) => text);
  if (gains.length === 0) return 'The two plays have nearly the same winning and gammon chances.';
  const sentence = `The best play has ${joinList(gains)}`;
  return costs.length > 0 ? `${sentence}, but ${joinList(costs)}.` : `${sentence}.`;
}

function compare(best: Evaluation, played: Evaluation): Difference[] {
  return [
    difference('wins', best.win - played.win, true),
    difference('gammons won', best.winGammon - played.winGammon, true),
    difference('gammons lost', best.loseGammon - played.loseGammon, false),
    difference('backgammons won', best.winBackgammon - played.winBackgammon, true),
    difference('backgammons lost', best.loseBackgammon - played.loseBackgammon, false),
  ]
    .filter(({ size }) => size >= config.feedback.explainMinChange)
    .sort((a, b) => b.size - a.size);
}

function difference(name: string, change: number, moreIsBetter: boolean): Difference {
  const size = Math.round(Math.abs(change) * 1000) / 1000;
  const percent = (size * 100).toFixed(1).replace(/\.0$/, '');
  return {
    text: `${percent}% ${change > 0 ? 'more' : 'fewer'} ${name}`,
    isGain: change > 0 === moreIsBetter,
    size,
  };
}

function joinList(items: readonly string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`;
}
