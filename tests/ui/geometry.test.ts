import { describe, expect, it } from 'vitest';
import { BAR } from '../../src/domain/board';
import { barSpot, BoardLayout, spotOf, WIDTH } from '../../src/ui/board/geometry';

describe('BoardLayout', () => {
  it('fills a tall space, and shows more checkers of a stack there', () => {
    expect(BoardLayout.filling(WIDTH, 480).height).toBe(480);
    expect(BoardLayout.filling(WIDTH, 480).maxStack).toBe(7);
    expect(BoardLayout.filling(2 * WIDTH, 960).height).toBe(480);
  });

  it('stays within limits when the space is very flat, very tall or not there yet', () => {
    expect(BoardLayout.filling(WIDTH, 100).height).toBe(364);
    expect(BoardLayout.filling(WIDTH, 100).maxStack).toBe(5);
    expect(BoardLayout.filling(WIDTH, 2000).height).toBe(520);
    expect(BoardLayout.filling(0, 0).height).toBe(364);
  });

  it.each([364, 450, 520])('finds the point under every checker on a board %i high', (height) => {
    const layout = new BoardLayout(height);
    for (let index = 0; index < layout.maxStack; index++) {
      expect(layout.pointAt({ x: 15, y: layout.checkerY(spotOf(13), index) })).toBe(13);
      expect(layout.pointAt({ x: 15, y: layout.checkerY(spotOf(12), index) })).toBe(12);
    }
  });

  it.each([364, 520])('keeps hit checkers on their own half of a board %i high', (height) => {
    const layout = new BoardLayout(height);
    for (let index = 0; index < layout.maxStack; index++) {
      const mine = layout.checkerY(barSpot(true), index);
      expect(mine).toBeGreaterThan(14);
      expect(mine).toBeLessThan(height / 2 - 14);
      expect(layout.checkerY(barSpot(false), index)).toBe(height - mine);
      expect(layout.pointAt({ x: barSpot(true).x, y: mine })).toBe(BAR);
    }
  });
});
