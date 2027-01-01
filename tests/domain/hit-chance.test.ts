import { expect, it } from 'vitest';
import { Board } from '../../src/domain/board';
import { hitThreat } from '../../src/domain/hit-chance';

it('counts the rolls that can hit, including both dice together', () => {
  // One lone black checker six points ahead of one white checker: any 6, 5-1, 4-2, 3-3, 2-2, and nothing else.
  const board = Board.of({ 12: 1, 1: 14 }, { 19: 1, 1: 14 });
  expect(hitThreat(board, 'white')).toEqual({ chance: 17 / 36, points: [19] });
});

it('is zero once the sides have passed each other', () => {
  expect(hitThreat(Board.of({ 1: 15 }, { 1: 15 }), 'white')).toEqual({ chance: 0, points: [] });
});

it('names every checker that can be hit, and no pair', () => {
  // White comes in from 24. The pair on black's 6 is safe, and the lone checkers on 5 and 3 aren't.
  const board = Board.of({ 24: 1, 1: 14 }, { 6: 2, 5: 1, 3: 1, 13: 11 });
  expect(hitThreat(board, 'white').points).toEqual([5, 3]);
});
