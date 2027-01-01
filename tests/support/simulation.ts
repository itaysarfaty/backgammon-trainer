import { expect } from 'vitest';
import { Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Game } from '../../src/domain/game';
import { randomInt } from '../../src/domain/random';
import { SeededRandom } from './seeded-random';

/** Plays one game with random legal plays, checking the board after every turn. */
export function playRandomGame(seed: number): void {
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
