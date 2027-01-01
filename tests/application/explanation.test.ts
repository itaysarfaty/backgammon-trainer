import { describe, expect, it } from 'vitest';
import { explain, hintFor } from '../../src/application/explanation';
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
): string {
  return explain({
    position: position.toData(),
    theme: 'other',
    played: { steps: findPlay(position, played).steps, evaluation: outlook(0, before) },
    best: { steps: findPlay(position, best).steps, evaluation: outlook(loss, { ...before, ...change }) },
    loss,
  }).reason;
}

// Nobody can be hit any more, and both plays look alike.
const race = whiteToPlay({ 6: 5, 5: 5, 4: 5 }, { 6: 15 }, [2, 1]);
const inRace = (change: Parameters<typeof outlook>[1], loss?: number) =>
  explainPlays(race, '6/3', '5/3 4/3', change, loss);

describe('what the best move is worth', () => {
  it('counts games out of 100, with the gain first and then a cost', () => {
    expect(inRace({ win: 0.54, loseGammon: 0.23 })).toBe(
      'In 100 games, the best move wins 4 more, but takes 9 more double losses.',
    );
  });

  it('names only the biggest gain, in the right number', () => {
    expect(inRace({ win: 0.51, loseGammon: 0.1 })).toBe('In 100 games, the best move avoids 4 double losses.');
    expect(inRace({ loseGammon: 0.13 })).toBe('In 100 games, the best move avoids 1 double loss.');
  });

  it('says so when nothing stands out', () => {
    expect(inRace({ win: 0.501 })).toBe('The best move works out a little better overall.');
  });

  it('praises a move that was nearly the best', () => {
    expect(inRace({ win: 0.51 }, 0.02)).toBe(
      'Almost as good as the best move. In 100 games, the best move wins 1 more.',
    );
  });

  it('has nothing to compare with the best move itself', () => {
    expect(inRace({}, 0)).toBe('You found the best move.');
  });
});

describe('what the best move does on the board', () => {
  const opening = { 24: 2, 13: 5, 8: 3, 6: 5 };

  it('names a hit', () => {
    const position = whiteToPlay(opening, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
    expect(explainPlays(position, '24/18', '8/4* 6/4')).toMatch(/^The best move hits a computer checker/);
  });

  it('compares the chances of being hit', () => {
    const position = whiteToPlay(opening, opening, [3, 1]);
    expect(explainPlays(position, '8/7 8/5', '8/5 6/5')).toMatch(
      /^The best move is safe from hits\. After yours, the computer can hit a checker marked ! on \d+% of its rolls\./,
    );
  });

  it('admits when the best move takes more risk', () => {
    const position = whiteToPlay(opening, opening, [3, 1]);
    expect(explainPlays(position, '8/5 6/5', '8/7 8/5')).toContain('is easier to hit, at the checkers marked !, but worth the risk here.');
  });
});

describe('a lesson', () => {
  const position = whiteToPlay({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
  const graded = (played: string, loss: number) => ({
    position: position.toData(),
    theme: 'other' as const,
    lesson: 'hit' as const,
    played: { steps: findPlay(position, played).steps, evaluation: outlook(0, before) },
    best: { steps: findPlay(position, '8/4* 6/4').steps, evaluation: outlook(loss, { ...before, win: 0.54 }) },
    loss,
  });

  it('takes the place of the facts about the boards, and gives the hint', () => {
    expect(explain(graded('24/18', 0.1))).toMatchObject({
      lesson: 'Hit when it counts.',
      reason:
        'Every good move here hits a computer checker and sends it all the way back. In 100 games, the best move wins 4 more.',
    });
    expect(hintFor(graded('24/18', 0.1))).toBe('You can hit a checker here.');
  });

  it('is given for a right answer too', () => {
    expect(explain(graded('8/4* 6/4', 0))).toMatchObject({
      lesson: 'Hit when it counts.',
      reason: expect.stringMatching(/^Every good move here hits/) as string,
    });
  });

  it('is left out when my move was wrong for another reason', () => {
    expect(explain(graded('24/22 8/4*', 0.1)).lesson).toBeNull();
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
    expect(hint(hitting, '24/18', '8/4* 6/4')).toBe('You can hit a checker here.');
    const start = whiteToPlay(opening, opening, [3, 1]);
    expect(hint(start, '8/7 8/5', '8/5 6/5')).toBe('You can leave your checkers safer than that.');
  });

  it('falls back to which checkers to move', () => {
    expect(hint(race, '6/3', '5/3 4/3')).toBe('Try a different checker.');
    const wide = whiteToPlay({ 9: 1, 8: 1, 6: 13 }, { 6: 15 }, [2, 1]);
    expect(hint(wide, '9/7 6/5', '9/8 6/4')).toBe('You picked the right checkers, but they have a better place to go.');
  });
});
