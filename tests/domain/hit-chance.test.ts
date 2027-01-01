import { expect, it } from 'vitest';
import { Board } from '../../src/domain/board';
import { hitChance } from '../../src/domain/hit-chance';

it('counts the rolls that can hit, including both dice together', () => {
  // One lone black checker six points ahead of one white checker: any 6, 5-1, 4-2, 3-3, 2-2, and nothing else.
  const board = Board.of({ 12: 1, 1: 14 }, { 19: 1, 1: 14 });
  expect(hitChance(board, 'white')).toBe(17 / 36);
});

it('is zero once the sides have passed each other', () => {
  expect(hitChance(Board.of({ 1: 15 }, { 1: 15 }), 'white')).toBe(0);
});
