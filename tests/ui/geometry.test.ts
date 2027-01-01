import { describe, expect, it } from 'vitest';
import { BoardLayout, WIDTH } from '../../src/ui/board/geometry';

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
      expect(layout.pointAt({ x: 15, y: layout.checkerY(true, index) })).toBe(13);
      expect(layout.pointAt({ x: 15, y: layout.checkerY(false, index) })).toBe(12);
    }
  });
});
