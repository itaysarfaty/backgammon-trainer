import { config } from '../config';
import type { Decision } from './records';

/** The game's costliest mistakes, worst first. */
export function costliestMistakes(decisions: readonly Decision[], gameId: string): Decision[] {
  return decisions
    .filter((decision) => decision.gameId === gameId && decision.loss >= config.feedback.mistakeLoss)
    .sort((a, b) => b.loss - a.loss)
    .slice(0, config.feedback.reviewSize);
}
