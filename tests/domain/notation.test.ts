import { expect, it } from 'vitest';
import { Board, type Step } from '../../src/domain/board';
import { checkerMoves } from '../../src/domain/play';
import { formatPlay } from '../support/notation';

const step = (from: number, to: number): Step => ({ from, to });

it.each<[string, Board, Step[]]>([
  ['8/5 6/5', Board.initial(), [step(6, 5), step(8, 5)]],
  ['24/20', Board.initial(), [step(24, 21), step(21, 20)]],
  ['13/11(2) 6/4(2)', Board.initial(), [step(6, 4), step(13, 11), step(6, 4), step(13, 11)]],
  ['bar/22 6/off', Board.of({ 25: 1, 6: 1 }, { 1: 15 }), [step(25, 22), step(6, 0)]],
  ['13/7*/5', Board.of({ 13: 1 }, { 18: 1 }), [step(13, 7), step(7, 5)]],
  ['13/5*', Board.of({ 13: 1 }, { 20: 1 }), [step(13, 7), step(7, 5)]],
  ['6/2*(2)', Board.of({ 6: 2 }, { 23: 1 }), [step(6, 2), step(6, 2)]],
])('writes %s', (notation, board, steps) => {
  expect(formatPlay(board, 'white', steps)).toBe(notation);
});

it('follows each checker from its start to its end', () => {
  const steps = [
    { from: 13, to: 8 },
    { from: 24, to: 22 },
    { from: 8, to: 5 },
  ];
  expect(checkerMoves(steps)).toEqual([
    { from: 13, to: 5 },
    { from: 24, to: 22 },
  ]);
});
