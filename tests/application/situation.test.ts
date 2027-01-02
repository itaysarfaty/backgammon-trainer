import { describe, expect, it } from 'vitest';
import { describeSituation } from '../../src/application/situation';
import { loadStarterSet } from '../../src/application/starter-set';
import { BAR } from '../../src/domain/board';
import { whiteToPlay } from '../support/positions';

const initial = { 24: 2, 13: 5, 8: 3, 6: 5 };

describe('what I am looking at', () => {
  it('says what the board shows', () => {
    expect(describeSituation(whiteToPlay(initial, initial, [3, 1]))).toBe('The game has just started');
    expect(describeSituation(whiteToPlay({ 6: 15 }, { 6: 15 }, [3, 1]))).toBe('All your checkers are home');
    expect(describeSituation(whiteToPlay({ 25: 1, 6: 14 }, initial, [3, 1]))).toBe('One of your checkers was captured');
    expect(describeSituation(whiteToPlay({ 9: 2, 6: 13 }, { 5: 15 }, [3, 1]))).toBe('No more captures, and you’re behind');
  });

  it('is true in every starter position', () => {
    const lines = new Set<string>();
    for (const { position } of loadStarterSet()) {
      const { board } = position;
      const line = describeSituation(position);
      lines.add(line);
      const pairsIn = (side: 'white' | 'black') => [19, 20, 21, 22, 23, 24].filter((point) => board.holds(side, point)).length;
      const lead = board.pipCount('black') - board.pipCount('white');
      if (line.startsWith('No more captures')) expect(board.hasContact()).toBe(false);
      if (line.includes('no pair in your home')) expect(pairsIn('black')).toBe(0);
      if (line.includes('no pair in the computer’s')) expect(pairsIn('white')).toBe(0);
      if (line.startsWith('You’re far behind')) expect(lead < 0 && pairsIn('white') >= 2).toBe(true);
      if (line.startsWith('The computer is far behind')) expect(lead > 0 && pairsIn('black') >= 2).toBe(true);
      if (line.startsWith('Your back checkers')) expect(board.holds('white', board.rearmost('white'))).toBe(true);
      if (line.startsWith('The computer’s back checkers')) expect(board.holds('black', board.rearmost('black'))).toBe(true);
      if (line.startsWith('You’re closer')) expect(lead).toBeGreaterThan(0);
      if (line.startsWith('The computer is closer')) expect(lead).toBeLessThan(0);
      if (line.includes('was captured')) expect(board.count('white', BAR)).toBeGreaterThan(0);
      // It has to fit on one line on a phone.
      expect(line.length).toBeLessThanOrEqual(40);
    }
    expect(lines.size).toBeGreaterThan(5);
  });
});
