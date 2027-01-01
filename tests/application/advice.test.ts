import { expect, it } from 'vitest';
import { adviseOn } from '../../src/application/advice';
import type { Decision } from '../../src/application/records';
import { Board } from '../../src/domain/board';
import type { Theme } from '../../src/domain/theme';

const position = { board: Board.initial().toData(), side: 'white', dice: [3, 1] };
const moves = (theme: Theme, losses: number[]) => losses.map((loss, decidedAt) => ({ theme, loss, decidedAt, lesson: null, position }) as unknown as Decision);

it('advises on real mistakes only', () => {
  const allGood = moves('holding', [0.04, 0.04, 0.04, 0.04, 0.04, 0.04]);
  expect(adviseOn(allGood)).toEqual({ next: null, example: null, improving: null });
  const attacks = moves('blitz', [0.1, 0.1, 0, 0, 0, 0, 0, 0]);
  const advice = adviseOn([...allGood, ...attacks]);
  expect(advice.next).toMatchObject({ situation: { theme: 'blitz', decisions: 8, good: 6 } });
  // The latest mistake, not a good move after it.
  expect(advice.example).toBe(attacks[1]);
});
