import { config } from '../config';
import type { Evaluation } from './engine';
import type { GradedPlay } from './records';

interface Difference {
  readonly text: string;
  readonly isGain: boolean;
  readonly size: number;
}

/**
 * Compares the best move with mine in one sentence of at most two facts, from engine numbers only,
 * such as "The best move wins 4% more games, but loses 9% more gammons."
 */
export function explain({ played, best, loss }: GradedPlay): string {
  if (loss === 0) return 'You found the best move.';
  const differences = compare(best.evaluation, played.evaluation);
  const main = differences.find(({ isGain }) => isGain);
  if (!main) return 'No single chance stands out. The best move is a little better overall.';
  const second = differences.find((difference) => difference !== main);
  const rest = second ? `${second.isGain ? ' and' : ', but'} ${second.text}` : '';
  return `The best move ${main.text}${rest}.`;
}

/** The differences big enough to mention, biggest first. */
function compare(best: Evaluation, played: Evaluation): Difference[] {
  return [
    difference('wins', 'games', best.win - played.win),
    difference('wins', 'gammons', best.winGammon - played.winGammon),
    difference('loses', 'gammons', best.loseGammon - played.loseGammon),
    difference('wins', 'backgammons', best.winBackgammon - played.winBackgammon),
    difference('loses', 'backgammons', best.loseBackgammon - played.loseBackgammon),
  ]
    .filter(({ size }) => size >= config.feedback.explainMinChange)
    .sort((a, b) => b.size - a.size);
}

function difference(verb: 'wins' | 'loses', noun: string, change: number): Difference {
  const size = Math.round(Math.abs(change) * 1000) / 1000;
  return {
    text: `${verb} ${Math.round(size * 100)}% ${change > 0 ? 'more' : 'fewer'} ${noun}`,
    isGain: change > 0 === (verb === 'wins'),
    size,
  };
}
