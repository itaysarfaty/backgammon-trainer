import { describe, expect, it } from 'vitest';
import { BAR, Board, OFF } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Play } from '../../src/domain/play';
import { Position } from '../../src/domain/position';
import { TurnBuilder } from '../../src/domain/turn-builder';
import { notations, PARKED, whiteToPlay } from '../support/positions';

describe('board', () => {
  it('starts with 167 pips and 15 checkers a side', () => {
    const board = Board.initial();
    expect(board.pipCount('white')).toBe(167);
    expect(board.pipCount('black')).toBe(167);
    expect(board.hasContact()).toBe(true);
  });

  it('rejects a wrong number of checkers and shared points', () => {
    expect(() => Board.of({ 6: 16 }, PARKED)).toThrow();
    expect(() => Board.of({ 24: 1 }, PARKED)).toThrow();
  });

  it('sends a hit checker to the bar', () => {
    const board = Board.of({ 8: 1 }, { 20: 1, 1: 1 }).step('white', { from: 8, to: 5 });
    expect(board.count('black', BAR)).toBe(1);
    expect(board.count('black', 20)).toBe(0);
    expect(board.count('white', 5)).toBe(1);
  });

  it('has no contact once the sides have passed each other', () => {
    expect(Board.of({ 6: 5 }, { 18: 5 }).hasContact()).toBe(false);
    expect(Board.of({ 6: 5 }, { 20: 5 }).hasContact()).toBe(true);
  });
});

describe('opening moves', () => {
  it('has 16 distinct plays for 3-1, as the engine does', () => {
    expect(new Position(Board.initial(), 'white', new Dice(3, 1)).legalPlays()).toHaveLength(16);
  });

  it('gives both sides the same choices', () => {
    for (const dice of Dice.all()) {
      const white = new Position(Board.initial(), 'white', dice);
      const black = new Position(Board.initial(), 'black', dice);
      expect(notations(black)).toEqual(notations(white));
      expect(black.key).toBe(white.key);
    }
  });
});

describe('bar entry', () => {
  it('must enter before moving anything else', () => {
    const plays = notations(whiteToPlay({ [BAR]: 1, 6: 14 }, { 1: 2, 4: 13 }, [5, 2]));
    expect(plays.length).toBeGreaterThan(0);
    expect(plays.every((play) => play.startsWith('bar/'))).toBe(true);
  });

  it('enters with the only open die', () => {
    // Black holds its 5 point, so white cannot enter with a 5.
    expect(notations(whiteToPlay({ [BAR]: 2, 1: 13 }, { 5: 15 }, [5, 2]))).toEqual(['bar/23']);
  });

  it('has no legal move against a closed board', () => {
    const closed = { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 5 };
    expect(notations(whiteToPlay({ [BAR]: 1, 6: 14 }, closed, [3, 1]))).toEqual([]);
  });

  it('can hit while entering', () => {
    expect(notations(whiteToPlay({ [BAR]: 1 }, { 3: 1, 2: 14 }, [3, 2]))).toEqual(['bar/22*/20']);
  });

  it('enters up to four checkers with a double', () => {
    expect(notations(whiteToPlay({ [BAR]: 4, 1: 11 }, { 1: 15 }, [3, 3]))).toEqual(['bar/22(4)']);
    expect(notations(whiteToPlay({ [BAR]: 3, 1: 12 }, { 1: 15 }, [3, 3]))).toEqual(['bar/22(2) bar/19']);
  });
});

describe('using the dice', () => {
  it('uses both dice when one order allows it', () => {
    // 10/4 first leaves no 5. Only 10/5 and then the 6 from 13 use both dice.
    const position = whiteToPlay({ 13: 1, 10: 1 }, { 18: 2, 20: 2, 24: 1 }, [6, 5]);
    for (const play of position.legalPlays()) expect(play.steps).toHaveLength(2);
  });

  it('rejects a first step that would waste the other die', () => {
    // From 12 with 4-2, 12/10 then 10/6 works, while 12/8 is blocked.
    const position = whiteToPlay({ 12: 1 }, { 17: 2 }, [4, 2]);
    const turn = TurnBuilder.start(position);
    expect(turn.destinationsFrom(12)).toEqual([10, 6]);
    expect(notations(position)).toEqual(['12/6']);
  });

  it('plays the higher die when only one of them fits', () => {
    // White can play 20/14 or 20/15, but not both, since 9 is blocked.
    const position = whiteToPlay({ 20: 1 }, { 16: 2 }, [6, 5]);
    expect(notations(position)).toEqual(['20/14']);
    expect(TurnBuilder.start(position).destinationsFrom(20)).toEqual([14]);
  });

  it('plays the lower die when the higher one does not fit', () => {
    expect(notations(whiteToPlay({ 20: 1 }, { 11: 2, 16: 2 }, [6, 5]))).toEqual(['20/15']);
  });

  it('plays as much of a double as possible', () => {
    // 20, 17 and 14 are open for a 3, but 11 is blocked.
    expect(notations(whiteToPlay({ 20: 1 }, { 14: 2 }, [3, 3]))).toEqual(['20/14']);
  });

  it('plays all four parts of a double', () => {
    for (const play of new Position(Board.initial(), 'white', new Dice(2, 2)).legalPlays()) {
      expect(play.steps).toHaveLength(4);
    }
  });
});

describe('bearing off', () => {
  it('needs every checker at home', () => {
    expect(notations(whiteToPlay({ 8: 1, 1: 1 }, PARKED, [1, 1]))).toEqual(['8/5 1/off', '8/4'].sort());
  });

  it('may start in the turn that brings the last checker home', () => {
    expect(notations(whiteToPlay({ 7: 1, 3: 1 }, PARKED, [3, 1]))).toContain('7/6 3/off');
  });

  it('uses a higher die only for the rearmost checker', () => {
    const turn = TurnBuilder.start(whiteToPlay({ 4: 1, 2: 1 }, PARKED, [6, 5]));
    expect(turn.sources).toEqual([4]);
    expect(turn.destinationsFrom(4)).toEqual([OFF]);
  });

  it('must move a checker when one sits behind the exact point', () => {
    expect(notations(whiteToPlay({ 6: 2 }, PARKED, [5, 4]))).toEqual(['6/2 6/1']);
  });

  it('bears off four checkers with a double', () => {
    expect(notations(whiteToPlay({ 3: 5 }, PARKED, [6, 6]))).toEqual(['3/off(4)']);
  });

  it('stops when the last checker is off', () => {
    expect(notations(whiteToPlay({ 1: 1 }, PARKED, [6, 1]))).toEqual(['1/off']);
  });

  it('is not allowed from the bar', () => {
    const plays = notations(whiteToPlay({ [BAR]: 1, 1: 5 }, { 6: 2 }, [3, 1]));
    expect(plays.some((play) => play.includes('off'))).toBe(false);
  });
});

describe('building a turn', () => {
  const position = new Position(Board.initial(), 'white', new Dice(3, 1));

  it('accepts any legal order and compares plays by the final board', () => {
    const one = TurnBuilder.start(position).move(8, 5).move(6, 5).toPlay();
    const other = TurnBuilder.start(position).move(6, 5).move(8, 5).toPlay();
    expect(one.steps).not.toEqual(other.steps);
    expect(one.equals(other)).toBe(true);
  });

  it('moves a checker with both dice at once, and takes both back together', () => {
    const turn = TurnBuilder.start(position).move(24, 20);
    expect(turn.isComplete).toBe(true);
    expect(turn.steps).toHaveLength(2);
    expect(turn.undo().steps).toHaveLength(0);
  });

  it('tells which dice a move takes', () => {
    const turn = TurnBuilder.start(position);
    expect(turn.diceTo(24, 21)).toEqual([3]);
    expect(turn.diceTo(24, 20)).toEqual([3, 1]);
    const double = TurnBuilder.start(whiteToPlay({ 20: 1, 6: 3 }, { 1: 2 }, [3, 3]));
    expect(double.diceTo(20, 11)).toEqual([3, 3, 3]);
    expect(double.move(20, 14).diceTo(14, 8)).toEqual([3, 3]);
  });

  it('leaves the choice to me when only one of the ways there hits', () => {
    // 13/10/9 passes a lone checker on 10, and 13/12/9 passes it by.
    const turn = TurnBuilder.start(whiteToPlay({ 13: 1, 1: 14 }, { 15: 1, 1: 14 }, [3, 1]));
    expect(turn.destinationsFrom(13)).toEqual([12, 10]);
    expect(turn.move(13, 10).destinationsFrom(10)).toEqual([9]);
  });

  it('undoes one move at a time and cannot finish early', () => {
    const turn = TurnBuilder.start(position).move(8, 5);
    expect(turn.isComplete).toBe(false);
    expect(() => turn.toPlay()).toThrow();
    expect(turn.undo().board.equals(position.board)).toBe(true);
    expect(() => turn.move(24, 21)).toThrow();
  });

  it('reaches every legal final board step by step, and no other', () => {
    const cases = [
      position,
      whiteToPlay({ 6: 3, 5: 2, 3: 3, 2: 1 }, { 1: 2, 24: 1 }, [5, 3]),
      whiteToPlay({ 4: 2, 3: 1, 1: 3 }, PARKED, [6, 3]),
      whiteToPlay({ [BAR]: 1, 13: 4, 8: 3, 6: 5 }, { 6: 5, 8: 3, 13: 5, 24: 2 }, [2, 2]),
    ];
    for (const each of cases) {
      const reached = new Set<string>();
      const explore = (turn: TurnBuilder): void => {
        if (turn.isComplete) reached.add(turn.board.key('white'));
        for (const from of turn.sources) {
          for (const to of turn.destinationsFrom(from)) explore(turn.move(from, to));
        }
      };
      explore(TurnBuilder.start(each));
      expect([...reached].sort()).toEqual(each.legalPlays().map((play) => play.result.key('white')).sort());
    }
  });
});

describe('play', () => {
  it('refuses to move onto a blocked point', () => {
    expect(() => Play.from(Board.initial(), 'white', [{ from: 24, to: 19 }])).toThrow();
  });
});
