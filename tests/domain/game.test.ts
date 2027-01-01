import { describe, expect, it } from 'vitest';
import { BAR, Board, type PointCounts } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Game } from '../../src/domain/game';
import { Position } from '../../src/domain/position';
import { randomInt } from '../../src/domain/random';
import { findPlay, whiteToPlay } from '../support/positions';
import { SeededRandom } from '../support/seeded-random';

describe('game', () => {
  it('gives the first move to the higher opening die', () => {
    expect(Game.start('g', { white: 2, black: 5 }).sideToMove).toBe('black');
    expect(Game.start('g', { white: 6, black: 5 }).sideToMove).toBe('white');
    expect(() => Game.start('g', { white: 4, black: 4 })).toThrow();
  });

  it('rejects illegal plays and early passes', () => {
    const game = Game.start('g', { white: 3, black: 1 });
    const other = new Position(Board.initial(), 'white', new Dice(6, 5)).legalPlays()[0];
    expect(other && (() => game.play(other))).toThrow('Illegal play');
    expect(() => game.pass()).toThrow();
  });

  it('skips a side that cannot move', () => {
    const closed = { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 5 };
    const game = Game.fromPosition('g', whiteToPlay({ [BAR]: 1, 6: 14 }, closed, [3, 1])).pass();
    expect(game.sideToMove).toBe('black');
    expect(game.lastTurn?.steps).toEqual([]);
  });

  it.each<[string, PointCounts, string]>([
    ['single', { 6: 14 }, 'the loser has borne off a checker'],
    ['gammon', { 6: 15 }, 'the loser has borne off nothing'],
    ['backgammon', { 6: 14, 19: 1 }, "a checker is in the winner's home"],
    ['backgammon', { 6: 14, [BAR]: 1 }, 'a checker is on the bar'],
    ['gammon', { 6: 14, 18: 1 }, "a checker is just outside the winner's home"],
  ])('scores a %s when %s', (kind, black) => {
    const position = whiteToPlay({ 1: 1 }, black, [6, 5]);
    const game = Game.fromPosition('g', position).play(findPlay(position, '1/off'));
    expect(game.result).toEqual({ winner: 'white', kind });
    expect(game.position).toBeNull();
  });
});

describe('simulated games', () => {
  // Split into groups so that no single test runs long.
  it.each([0, 1, 2, 3, 4])('finishes 100 seeded random games legally (group %i)', (group) => {
    for (let seed = group * 100; seed < (group + 1) * 100; seed++) playRandomGame(seed);
  });
});

function playRandomGame(seed: number): void {
  const random = new SeededRandom(seed);
  let game = Game.start(`game-${seed}`, seed % 2 ? { white: 3, black: 1 } : { white: 2, black: 6 });
  while (!game.result) {
    if (!game.dice) game = game.roll(Dice.roll(random));
    const plays = game.position?.legalPlays() ?? [];
    const play = plays[randomInt(random, plays.length)];
    game = play ? game.play(play) : game.pass();
    // Board.fromData checks for 15 checkers a side and for shared points.
    Board.fromData(game.board.toData());
    if (game.turns.length > 2000) throw new Error(`Game ${seed} does not finish`);
  }
  const replayed = Game.fromData(game.toData());
  expect(replayed.board.equals(game.board)).toBe(true);
  expect(replayed.result).toEqual(game.result);
}
