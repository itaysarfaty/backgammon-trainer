import { expect, it } from 'vitest';
import { formatShares } from '../../src/ui/format';

it('rounds shares to whole percentages, unless that hides a difference', () => {
  expect(formatShares([0.917, 0.611])).toEqual(['92%', '61%']);
  expect(formatShares([0.502, 0.504])).toEqual(['50.2%', '50.4%']);
  expect(formatShares([0.5, 0.5])).toEqual(['50%', '50%']);
});
