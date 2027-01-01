import { expect, it } from 'vitest';
import { alignPlays } from '../../src/application/play-routes';
import { BAR } from '../../src/domain/board';
import type { Position } from '../../src/domain/position';
import { findPlay, whiteToPlay } from '../support/positions';

const align = (position: Position, played: string, best: string) =>
  alignPlays(position.board, position.side, {
    played: findPlay(position, played).steps,
    best: findPlay(position, best).steps,
  });

// A hit checker of mine comes in on 21 in both moves, and hits there.
const fromReview = whiteToPlay(
  { [BAR]: 1, 22: 1, 13: 3, 8: 5, 6: 5 },
  { 6: 3, 5: 2, 4: 1, 8: 2, 13: 5, 16: 1, 22: 1 },
  [6, 4],
);

it('keeps a stop that both plays use', () => {
  expect(align(fromReview, 'bar/21*/15', 'bar/21* 22/16')).toEqual({
    played: [{ from: BAR, to: 21 }, { from: 21, to: 15 }],
    best: [{ from: BAR, to: 21 }, { from: 22, to: 16 }],
  });
});

it('takes the stop that has more in common', () => {
  const start = whiteToPlay({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 13: 5, 8: 3, 6: 5 }, [6, 2]);
  for (const [best, stop] of [['24/18 13/11', 18], ['24/22 13/7', 22]] as const) {
    expect(align(start, '24/16', best).played).toEqual([{ from: 24, to: stop }, { from: stop, to: 16 }]);
  }
});
