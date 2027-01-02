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
    expect(inRace({ win: 0.54, loseGammon: 0.23 })).toMatchObject({
      played: { sentence: 'Wins less often.' },
      best: { sentence: 'It wins 4 more games in 100.' },
    });
    expect(inRace({ win: 0.51, loseGammon: 0.1 })).toMatchObject({
      played: { sentence: 'Loses double more often.' },
      best: { sentence: 'It loses double 4 fewer times in 100.' },
    });
  });

  it('is only a little worse when nothing stands out', () => {
    expect(inRace({ win: 0.501 }).played.sentence).toBe('Works out a little worse.');
    expect(inRace({ win: 0.501 }).best.sentence).toBe('This is only a little better.');
  });

  it('can be the best one', () => {
    expect(inRace({}, 0).played.sentence).toBe('You found the best move.');
  });
});

describe('what the two moves do on the board', () => {
  const opening = { 24: 2, 13: 5, 8: 3, 6: 5 };

  it('names a hit, and marks the checker that my move missed', () => {
    const position = whiteToPlay(opening, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
    expect(explainPlays(position, '24/18', '8/4* 6/4')).toMatchObject({
      // The one on my 4, in the computer's numbering.
      played: {
        sentence: 'You could have captured this checker.',
        tone: 'good',
        marks: [{ side: 'black', point: 21, count: 1 }],
      },
      best: { sentence: 'Captures a checker, so it has to start over.', marks: [] },
    });
  });

  it('says when the best move is only harder to hit', () => {
    // A hit checker of mine comes in on 21 in both moves, and hits there.
    const entering = whiteToPlay({ 25: 1, 22: 1, 13: 3, 8: 5, 6: 5 }, { 6: 3, 5: 2, 4: 1, 8: 2, 13: 5, 16: 1, 22: 1 }, [6, 4]);
    expect(explainPlays(entering, 'bar/21*/15', 'bar/21* 22/16')).toMatchObject({
      best: { sentence: 'You’re harder to capture.' },
    });
    const start = whiteToPlay(opening, opening, [3, 1]);
    expect(explainPlays(start, '8/7 8/5', '8/5 6/5').best.sentence).toBe('You can’t be captured.');
  });

  it('marks the checkers that my move left open', () => {
    const start = whiteToPlay(opening, opening, [3, 1]);
    const at = (point: number) => ({ side: 'white', point, count: 1 });
    expect(explainPlays(start, '8/7 8/5', '8/5 6/5').played).toEqual({
      sentence: 'These 3 checkers can be captured.',
      tone: 'bad',
      marks: [at(8), at(7), at(5)],
    });
  });

  it('admits when the best move takes more risk', () => {
    const position = whiteToPlay(opening, opening, [3, 1]);
    expect(explainPlays(position, '8/5 6/5', '8/7 8/5').best.sentence).toBe('Easier to capture, but worth the risk.');
  });
});

describe('the best move, when the boards show no reason', () => {
  const sentence = (change: Parameters<typeof outlook>[1]) => inRace(change).best.sentence;

  it('tells the outcome that gains the most points', () => {
    expect(sentence({ win: 0.54, loseGammon: 0.11 })).toBe('It wins 4 more games in 100.');
    expect(sentence({ win: 0.51, loseGammon: 0.1 })).toBe('It loses double 4 fewer times in 100.');
    expect(sentence({ win: 0.49, winGammon: 0.3 })).toBe('It wins double 16 more times in 100.');
  });

  it('skips a difference that rounding would hide', () => {
    expect(sentence({ win: 0.504, loseGammon: 0.134 })).toBe('It loses double 1 fewer time in 100.');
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
      played: { sentence: 'Misses a pair near your home.' },
      // The one that it makes, and the one that my move broke up.
      best: { sentence: 'Checkers in a pair can’t be captured.', marks: [{ point: 8, count: 2 }, { point: 5, count: 2 }] },
    });
    expect(hintFor(graded('8/7 8/5', 0.1))).toBe('You can make a new pair near your home.');
  });

  it('is given for a right answer too', () => {
    expect(explain(graded('8/5 6/5', 0))).toMatchObject({
      played: { sentence: 'Checkers in a pair can’t be captured.', marks: [{ point: 5, count: 2 }] },
    });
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
    expect(hint(wide, '9/7 6/5', '9/8 6/4')).toBe('Right checkers, but there’s a better place.');
  });
});
