import { expect, it } from 'vitest';
import { trailOf } from '../../src/ui/board/trail';

it("marks only where the computer's checkers started and ended, in my point numbers", () => {
  const steps = [
    { from: 24, to: 18 },
    { from: 18, to: 14 },
    { from: 6, to: 2 },
    { from: 2, to: 0 },
  ];
  expect(trailOf({ side: 'black', dice: [6, 4], steps })).toEqual({ left: [1, 19], landed: [11] });
});
