import { expect, it } from 'vitest';
import { Board } from '../../src/domain/board';
import { Game } from '../../src/domain/game';
import { trailOf } from '../../src/ui/board/trail';

it("marks where the computer's checkers started and ended, in my point numbers, and counts hits", () => {
  const game = Game.fromData({
    id: 'g',
    startBoard: Board.of({ 7: 1, 6: 14 }, { 24: 2, 6: 13 }).toData(),
    firstSide: 'black',
    turns: [
      {
        side: 'black',
        dice: [6, 4],
        steps: [
          { from: 24, to: 18 },
          { from: 18, to: 14 },
        ],
      },
    ],
    dice: null,
  });
  expect(trailOf(game)).toEqual({ left: [1], landed: [11], hits: 1 });
});
