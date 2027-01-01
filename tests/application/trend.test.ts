import { expect, it } from 'vitest';
import type { Decision } from '../../src/application/records';
import { findTrend } from '../../src/application/trend';

/** Games of 20 moves each, with this many good ones. */
const games = (...good: number[]) =>
  good.flatMap((goodMoves, game) =>
    Array.from({ length: 20 }, (_, move) => ({ gameId: `${game}`, decidedAt: game * 100 + move, loss: move < goodMoves ? 0 : 0.2 }) as unknown as Decision),
  );

it('waits for enough games', () => {
  expect(findTrend([])).toEqual({ games: 0, shares: [], direction: 'steady' });
  expect(findTrend(games(5, 10, 15, 18, 19))).toEqual({ games: 5, shares: [], direction: 'steady' });
});

it('goes from my first games to my latest, in any order of storage', () => {
  const { shares, direction } = findTrend(games(10, 10, 10, 16, 16, 16).toReversed());
  expect(shares[0]).toBeCloseTo(0.5);
  expect(shares.at(-1)).toBeCloseTo(0.8);
  expect(direction).toBe('up');
  expect(findTrend(games(16, 16, 16, 10, 10, 10)).direction).toBe('down');
});

it('covers all games with a few points', () => {
  const { games: played, shares } = findTrend(games(...Array.from({ length: 40 }, (_, game) => (game < 20 ? 10 : 16))));
  expect(played).toBe(40);
  expect(shares).toHaveLength(8);
  expect([shares[0], shares.at(-1)]).toEqual([0.5, 0.8]);
});

it('takes a change that luck explains for none', () => {
  expect(findTrend(games(15, 14, 15, 15, 16, 15)).direction).toBe('steady');
});
