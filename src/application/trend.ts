import { config } from '../config';
import { type MoveSummary, summarize } from './progress-report';
import type { Decision } from './records';

/** How my share of good moves went, over all my games. */
export interface Trend {
  readonly games: number;
  /** Shares from 0 to 1, from my first games to now. Each covers several games. Empty until there are enough. */
  readonly shares: readonly number[];
  readonly direction: 'up' | 'steady' | 'down';
}

/**
 * Dice make some games much harder than others, so a single game says little. Each share covers a stretch of
 * games, and only a change that luck doesn't easily explain counts as one.
 */
export function findTrend(decisions: readonly Decision[]): Trend {
  const { minGames, gamesPerShare, maxShares, minChange } = config.trend;
  const byGame = Map.groupBy(
    decisions.toSorted((a, b) => a.decidedAt - b.decidedAt),
    ({ gameId }) => gameId,
  );
  const games = [...byGame.values()].map(summarize);
  if (games.length < minGames) return { games: games.length, shares: [], direction: 'steady' };

  const stretch = Math.max(gamesPerShare, Math.ceil(games.length / 4));
  const lastStart = games.length - stretch;
  const count = Math.min(maxShares, lastStart + 1);
  const stretches = Array.from({ length: count }, (_, index) => {
    const start = Math.round((index * lastStart) / (count - 1));
    return add(games.slice(start, start + stretch));
  });
  const first = add(games.slice(0, stretch));
  const last = add(games.slice(-stretch));
  const change = shareOf(last) - shareOf(first);
  const isClear = Math.abs(change) >= Math.max(minChange, spreadOf(first, last));
  return { games: games.length, shares: stretches.map(shareOf), direction: !isClear ? 'steady' : change > 0 ? 'up' : 'down' };
}

function add(games: readonly MoveSummary[]): MoveSummary {
  return {
    decisions: games.reduce((sum, { decisions }) => sum + decisions, 0),
    good: games.reduce((sum, { good }) => sum + good, 0),
  };
}

function shareOf({ good, decisions }: MoveSummary): number {
  return good / decisions;
}

/** How far apart two shares usually are by chance alone: the standard error of their difference. */
function spreadOf(one: MoveSummary, other: MoveSummary): number {
  const share = shareOf(add([one, other]));
  return Math.sqrt(share * (1 - share) * (1 / one.decisions + 1 / other.decisions));
}
