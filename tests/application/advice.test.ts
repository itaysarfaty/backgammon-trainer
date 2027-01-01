import { expect, it } from 'vitest';
import { adviseOn } from '../../src/application/advice';
import type { Decision } from '../../src/application/records';
import type { Theme } from '../../src/domain/theme';

const moves = (theme: Theme, losses: number[]) => losses.map((loss) => ({ theme, loss, lesson: null }) as unknown as Decision);

it('advises on real mistakes only', () => {
  const allGood = moves('holding', [0.04, 0.04, 0.04, 0.04, 0.04, 0.04]);
  expect(adviseOn(allGood)).toEqual({ next: null, improving: null });
  const attacks = moves('blitz', [0.1, 0.1, 0, 0, 0, 0, 0, 0]);
  expect(adviseOn([...allGood, ...attacks]).next).toMatchObject({ theme: { theme: 'blitz', decisions: 8, good: 6 } });
});
