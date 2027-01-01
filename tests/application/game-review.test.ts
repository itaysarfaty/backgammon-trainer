import { expect, it } from 'vitest';
import { reviewGames } from '../../src/application/game-review';
import type { Decision, FinishedGame } from '../../src/application/records';
import { Game } from '../../src/domain/game';

const finished = (id: string, finishedAt: number): FinishedGame => ({
  game: Game.start(id, { white: 3, black: 1 }).toData(),
  finishedAt,
});
const decision = (gameId: string, loss: number) => ({ gameId, loss }) as Decision;

it("picks each game's three costliest mistakes, worst first, and shows the latest game first", () => {
  const decisions = [0.06, 0.3, 0.04, 0.1, 0.2].map((loss) => decision('a', loss));
  const reviews = reviewGames([finished('a', 1), finished('b', 2)], [...decisions, decision('b', 0.04)]);
  expect(reviews.map(({ id, worst }) => [id, worst.map(({ loss }) => loss)])).toEqual([
    ['b', []],
    ['a', [0.3, 0.2, 0.1]],
  ]);
  expect(reviews[1]?.summary.decisions).toBe(5);
});
