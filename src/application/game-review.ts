import { config } from '../config';
import { Game, type GameResult } from '../domain/game';
import { isMistake } from './mistake-analyzer';
import { type MoveSummary, summarize } from './progress-report';
import type { Decision, FinishedGame } from './records';

export interface GameReview {
  readonly id: string;
  readonly finishedAt: number;
  readonly result: GameResult | null;
  readonly summary: MoveSummary;
  /** The game's costliest mistakes, worst first. */
  readonly worst: readonly Decision[];
}

/** Reviews finished games, the latest first. */
export function reviewGames(finished: readonly FinishedGame[], decisions: readonly Decision[]): GameReview[] {
  const byGame = Map.groupBy(decisions, ({ gameId }) => gameId);
  return finished
    .toSorted((a, b) => b.finishedAt - a.finishedAt)
    .map(({ game, finishedAt }) => {
      const own = byGame.get(game.id) ?? [];
      return {
        id: game.id,
        finishedAt,
        result: Game.fromData(game).result,
        summary: summarize(own),
        worst: own
          .filter(({ loss }) => isMistake(loss))
          .sort((a, b) => b.loss - a.loss)
          .slice(0, config.feedback.reviewSize),
      };
    });
}
