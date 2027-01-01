import { describe, expect, it } from 'vitest';
import { explain, type Explanation, hintFor } from '../../src/application/explanation';
import type { Position } from '../../src/domain/position';
import { outlook } from '../support/fakes';
import { findPlay, whiteToPlay } from '../support/positions';

const before = { win: 0.5, winGammon: 0.14, loseGammon: 0.14 };

function explainPlays(
  position: Position,
  played: string,
  best: string,
  change: Parameters<typeof outlook>[1] = {},
  loss = 0.1,
): Explanation {
  return explain({
    position: position.toData(),
    theme: 'other',
    played: { steps: findPlay(position, played).steps, evaluation: outlook(0, before) },
    best: { steps: findPlay(position, best).steps, evaluation: outlook(loss, { ...before, ...change }) },
    loss,
  });
}

// Nobody can be hit any more, and both plays look alike.
const race = whiteToPlay({ 6: 5, 5: 5, 4: 5 }, { 6: 15 }, [2, 1]);
const inRace = (change: Parameters<typeof outlook>[1], loss?: number) =>
  explainPlays(race, '6/3', '5/3 4/3', change, loss);

describe('a move that looks as good as the best one', () => {
  it('is told apart by the biggest gain', () => {
    expect(inRace({ win: 0.54, loseGammon: 0.23 })).toMatchObject({ played: 'Wins less often.', best: 'Wins more often.' });
    expect(inRace({ win: 0.51, loseGammon: 0.1 })).toMatchObject({
      played: 'Loses double more often.',
      best: 'Loses double less often.',
    });
  });

  it('is only a little worse when nothing stands out', () => {
    expect(inRace({ win: 0.501 }).best).toBe('Works out a little better.');
  });

  it('can be the best one', () => {
    expect(inRace({}, 0).played).toBe('You found the best move.');
  });
});

describe('what the two moves do on the board', () => {
  const opening = { 24: 2, 13: 5, 8: 3, 6: 5 };

  it('names a hit', () => {
    const position = whiteToPlay(opening, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
    expect(explainPlays(position, '24/18', '8/4* 6/4')).toMatchObject({
      played: 'Misses a chance to capture.',
      best: 'Captures a checker, so it has to start over.',
    });
  });

  it('compares the chances of being hit in words, and keeps them as numbers', () => {
    // A hit checker of mine comes in on 21 in both moves, and hits there.
    const entering = whiteToPlay({ 25: 1, 22: 1, 13: 3, 8: 5, 6: 5 }, { 6: 3, 5: 2, 4: 1, 8: 2, 13: 5, 16: 1, 22: 1 }, [6, 4]);
    expect(explainPlays(entering, 'bar/21*/15', 'bar/21* 22/16')).toMatchObject({
      played: 'You can be captured on almost every roll.',
      best: 'You’re harder to capture.',
      risk: { played: 33 / 36, best: 22 / 36 },
    });
    const start = whiteToPlay(opening, opening, [3, 1]);
    expect(explainPlays(start, '8/7 8/5', '8/5 6/5').best).toBe('You can’t be captured.');
  });

  it('points at the checkers that my move left open', () => {
    const start = whiteToPlay(opening, opening, [3, 1]);
    expect(explainPlays(start, '8/7 8/5', '8/5 6/5').exposed).toEqual({ points: [8, 7, 5], isAvoidable: true });
    expect(explainPlays(start, '8/5 6/5', '8/7 8/5').exposed).toBeNull();
  });

  it('admits when the best move takes more risk', () => {
    const position = whiteToPlay(opening, opening, [3, 1]);
    expect(explainPlays(position, '8/5 6/5', '8/7 8/5').best).toBe('Easier to capture, but worth the risk.');
  });
});

describe('what my move cost', () => {
  it('is the outcome that lost the most points', () => {
    expect(inRace({ win: 0.54, loseGammon: 0.11 }).cost).toEqual({ kind: 'win', played: 0.5, best: 0.54 });
    expect(inRace({ win: 0.51, loseGammon: 0.1 }).cost).toEqual({ kind: 'lose double', played: 0.14, best: 0.1 });
    expect(inRace({ win: 0.49, winGammon: 0.3 }).cost).toEqual({ kind: 'win double', played: 0.14, best: 0.3 });
  });

  it('skips a difference that rounding would hide', () => {
    expect(inRace({ win: 0.504, loseGammon: 0.134 }).cost.kind).toBe('lose double');
  });
});

describe('a lesson', () => {
  const position = whiteToPlay({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 13: 5, 8: 3, 6: 5 }, [3, 1]);
  const graded = (played: string, loss: number) => ({
    position: position.toData(),
    theme: 'other' as const,
    lesson: 'pair up' as const,
    played: { steps: findPlay(position, played).steps, evaluation: outlook(0, before) },
    best: { steps: findPlay(position, '8/5 6/5').steps, evaluation: outlook(loss, { ...before, win: 0.54 }) },
    loss,
  });

  it('comes before the facts about the boards, and gives the hint', () => {
    expect(explain(graded('8/7 8/5', 0.1))).toMatchObject({
      played: 'Misses a pair near your home.',
      best: 'Makes a safe pair near your home.',
    });
    expect(hintFor(graded('8/7 8/5', 0.1))).toBe('You can make a new pair near your home.');
  });

  it('is given for a right answer too', () => {
    expect(explain(graded('8/5 6/5', 0)).best).toBe('Makes a safe pair near your home.');
  });
});

describe('a hint', () => {
  const opening = { 24: 2, 13: 5, 8: 3, 6: 5 };
  const hint = (position: Position, played: string, best: string) =>
    hintFor({
      position: position.toData(),
      theme: 'other',
      played: { steps: findPlay(position, played).steps, evaluation: outlook(0) },
      best: { steps: findPlay(position, best).steps, evaluation: outlook(0.1) },
      loss: 0.1,
    });

  it('points at what the best move does', () => {
    const hitting = whiteToPlay(opening, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
    expect(hint(hitting, '24/18', '8/4* 6/4')).toBe('You can capture a checker here.');
    const start = whiteToPlay(opening, opening, [3, 1]);
    expect(hint(start, '8/7 8/5', '8/5 6/5')).toBe('You can leave your checkers safer than that.');
  });

  it('falls back to which checkers to move', () => {
    expect(hint(race, '6/3', '5/3 4/3')).toBe('Try a different checker.');
    const wide = whiteToPlay({ 9: 1, 8: 1, 6: 13 }, { 6: 15 }, [2, 1]);
    expect(hint(wide, '9/7 6/5', '9/8 6/4')).toBe('You picked the right checkers, but they have a better place to go.');
  });
});
