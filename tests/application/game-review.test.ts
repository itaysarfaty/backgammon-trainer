import { expect, it } from 'vitest';
import { costliestMistakes } from '../../src/application/game-review';
import type { Decision } from '../../src/application/records';

it("picks the game's three costliest mistakes, worst first", () => {
  const decision = (gameId: string, loss: number) => ({ gameId, loss }) as Decision;
  const decisions = [0.06, 0.3, 0.04, 0.1, 0.2].map((loss) => decision('a', loss));
  const picked = costliestMistakes([...decisions, decision('b', 0.9)], 'a');
  expect(picked.map(({ loss }) => loss)).toEqual([0.3, 0.2, 0.1]);
  expect(costliestMistakes([decision('a', 0.04)], 'a')).toEqual([]);
});
