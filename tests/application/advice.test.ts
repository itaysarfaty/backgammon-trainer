import { expect, it } from 'vitest';
import { adviseOn } from '../../src/application/advice';
import type { Decision } from '../../src/application/records';
import { Board } from '../../src/domain/board';
import type { Theme } from '../../src/domain/theme';

const position = { board: Board.initial().toData(), side: 'white', dice: [3, 1] };
const moves = (theme: Theme, losses: number[]) => losses.map((loss, decidedAt) => ({ theme, loss, decidedAt, lesson: null, position }) as unknown as Decision);

it('advises on real mistakes only', () => {
  const allGood = moves('holding', [0.04, 0.04, 0.04, 0.04, 0.04, 0.04]);
  expect(adviseOn(allGood)).toMatchObject({ next: null, example: null });
  const attacks = moves('blitz', [0.1, 0.1, 0, 0, 0, 0, 0, 0]);
  const advice = adviseOn([...allGood, ...attacks]);
  expect(advice.next).toMatchObject({ situation: { theme: 'blitz', decisions: 8, good: 6 } });
  // The latest mistake, not a good move after it.
  expect(advice.example).toBe(attacks[1]);
});

it('advises on the weakest skill before the costliest one, and never on a strong one', () => {
  const weak = moves('race', [0.05, 0.05, 0.05, 0.05, 0.05, 0, 0, 0, 0, 0]);
  const middling = moves('opening', [0.5, 0.5, 0.5, 0, 0, 0, 0, 0, 0, 0]);
  expect(adviseOn([...weak, ...middling])).toMatchObject({ next: { skill: 'finishing' }, example: weak[4] });
  expect(adviseOn(moves('opening', Array.from({ length: 10 }, () => 0))).next).toBeNull();
});
