import { expect, it } from 'vitest';
import { explain } from '../../src/application/explanation';
import { differenceOf, sharedDie } from '../../src/application/move-difference';
import { BAR } from '../../src/domain/board';
import type { Position } from '../../src/domain/position';
import { outlook } from '../support/fakes';
import { findPlay, whiteToPlay } from '../support/positions';

const difference = ({ board, side, dice }: Position, played: string, best: string, position: Position) => {
  const found = differenceOf(board, side, findPlay(position, played).steps, findPlay(position, best).steps);
  return { ...found, die: sharedDie(found, dice) };
};
const compare = (position: Position, played: string, best: string) => difference(position, played, best, position);

// A hit checker of mine comes in on 21 in both moves, and hits there.
const fromReview = whiteToPlay(
  { [BAR]: 1, 22: 1, 13: 3, 8: 5, 6: 5 },
  { 6: 3, 5: 2, 4: 1, 8: 2, 13: 5, 16: 1, 22: 1 },
  [6, 4],
);

it('finds the die that was played alike, also when one checker used both', () => {
  expect(compare(fromReview, 'bar/21*/15', 'bar/21* 22/16')).toEqual({
    shared: [{ from: BAR, to: 21 }],
    played: [{ from: 21, to: 15 }],
    best: [{ from: 22, to: 16 }],
    die: 4,
  });
});

it('takes the stop that has more in common', () => {
  const start = whiteToPlay({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 13: 5, 8: 3, 6: 5 }, [6, 2]);
  for (const [best, die] of [['24/18 13/11', 6], ['24/22 13/7', 2]] as const) {
    expect(compare(start, '24/16', best)).toMatchObject({ shared: [{ from: 24 }], die });
  }
});

it('shares nothing when different checkers moved', () => {
  const race = whiteToPlay({ 6: 5, 5: 5, 4: 5 }, { 6: 15 }, [2, 1]);
  expect(compare(race, '6/3', '5/3 4/3')).toMatchObject({ shared: [], die: null });
});

it('marks the checkers that the computer could hit after each move', () => {
  const graded = {
    position: fromReview.toData(),
    theme: 'other' as const,
    played: { steps: findPlay(fromReview, 'bar/21*/15').steps, evaluation: outlook(0) },
    best: { steps: findPlay(fromReview, 'bar/21* 22/16').steps, evaluation: outlook(0.06) },
    loss: 0.06,
  };
  const { reason, atRisk } = explain(graded);
  expect(reason).toContain('a checker marked ! on 61% of its rolls, not 92%');
  expect(atRisk).toEqual({ played: [22, 15], best: [21, 16] });
});
