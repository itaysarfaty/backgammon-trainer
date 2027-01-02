import { beforeAll, describe, expect, it } from 'vitest';
import { BAR, Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Game } from '../../src/domain/game';
import { Position } from '../../src/domain/position';
import { randomInt } from '../../src/domain/random';
import type { GnubgEngine } from '../../src/infrastructure/engine/gnubg-engine';
import type { GnubgRuntime } from '../../src/infrastructure/engine/gnubg-runtime';
import { startLocalEngine } from '../support/local-engine';
import { formatPlay } from '../support/notation';
import { findPlay, whiteToPlay } from '../support/positions';
import { SeededRandom } from '../support/seeded-random';

let engine: GnubgEngine;
let runtime: GnubgRuntime;

beforeAll(async () => {
  ({ engine, runtime } = await startLocalEngine());
});

describe('GNU Backgammon engine', () => {
  it.each(['white', 'black'] as const)('plays 8/5 6/5 with an opening 3-1 as %s', async (side) => {
    const position = new Position(Board.initial(), side, new Dice(3, 1));
    const [best] = await engine.rankPlays(position);
    expect(best && formatPlay(position.board, side, best.play.steps)).toBe('8/5 6/5');
    expect(best?.evaluation.equity).toBeCloseTo(0.159, 2);
  });

  it('sees an uneven position from the side to move', async () => {
    const ahead = { 6: 5, 5: 5, 4: 3 };
    const behind = { 13: 5, 8: 5, 6: 5 };
    const [asLeader] = await engine.rankPlays(new Position(Board.of(ahead, behind), 'white', new Dice(3, 1)));
    const [asTrailer] = await engine.rankPlays(new Position(Board.of(ahead, behind), 'black', new Dice(3, 1)));
    expect(asLeader?.evaluation.win).toBeGreaterThan(0.95);
    expect(asTrailer?.evaluation.win).toBeLessThan(0.05);
  });

  it('counts gammons in the win chance, and each gammon twice in the equity', async () => {
    const [best] = await engine.rankPlays(new Position(Board.initial(), 'white', new Dice(3, 1)));
    if (!best) throw new Error('No play');
    const { equity, win, winGammon, winBackgammon, loseGammon, loseBackgammon } = best.evaluation;
    expect(equity).toBeCloseTo(2 * win - 1 + winGammon - loseGammon + winBackgammon - loseBackgammon, 2);
  });

  it('returns nothing when there is no legal move', async () => {
    const closed = { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 5 };
    expect(await engine.rankPlays(whiteToPlay({ [BAR]: 1, 6: 14 }, closed, [3, 1]))).toEqual([]);
  });

  it('evaluates a given result as its own ranking does at full depth', async () => {
    const position = new Position(Board.initial(), 'white', new Dice(6, 4));
    const ranking = await engine.rankPlays(position);
    const deep = ranking.filter(({ isFullDepth }) => isFullDepth);
    expect(deep.length).toBeGreaterThan(0);
    for (const { play, evaluation } of deep) {
      expect(await engine.evaluateResult(position, play.result)).toEqual(evaluation);
    }
  });

  it('puts the plays that it searched fully before those it dropped early', async () => {
    const mine = { 3: 1, 4: 1, 5: 2, 6: 4, 7: 1, 8: 2, 13: 2, 20: 2 };
    const theirs = { 3: 1, 4: 1, 6: 4, 8: 3, 13: 6 };
    const ranking = await engine.rankPlays(whiteToPlay(mine, theirs, [5, 2]));
    const [best] = ranking;
    const dropped = ranking.filter(({ isFullDepth }) => !isFullDepth);
    expect(best?.isFullDepth).toBe(true);
    // The case is only telling while a dropped play has the higher number.
    expect(dropped[0]?.evaluation.equity).toBeGreaterThan(best?.evaluation.equity ?? 0);
    const deep = ranking.filter(({ isFullDepth }) => isFullDepth).map(({ evaluation }) => evaluation.equity);
    expect(deep).toEqual([...deep].sort((a, b) => b - a));
  });

  it('evaluates a play that wins the game at once', async () => {
    const position = whiteToPlay({ 1: 1 }, { 6: 15 }, [6, 5]);
    const evaluation = await engine.evaluateResult(position, findPlay(position, '1/off').result);
    expect(evaluation).toMatchObject({ equity: 2, win: 1, winGammon: 1 });
  });

  it('reports invalid input as an error', () => {
    expect(runtime.call('rank', '{')).toContain('"error"');
  });
});

describe('legal plays', () => {
  it('agree with the engine in 40 random games', () => {
    const random = new SeededRandom(7);
    let positions = 0;
    for (let index = 0; index < 40; index++) {
      let game = Game.start(`g${index}`, { white: 4, black: 2 });
      while (!game.result) {
        if (!game.dice) game = game.roll(Dice.roll(random));
        const { position } = game;
        if (!position) break;
        expect(engineResults(position)).toEqual(ourResults(position));
        positions++;
        const play = position.legalPlays()[randomInt(random, position.legalPlays().length)];
        game = play ? game.play(play) : game.pass();
      }
    }
    expect(positions).toBeGreaterThan(1000);
  });
});

function ourResults(position: Position): string[] {
  const { side } = position;
  return position.legalPlays().map((play) => play.result.key(side)).sort();
}

/** The engine's legal plays, without the slow evaluation. */
function engineResults({ board, side, dice }: Position): string[] {
  const points = (each: 'white' | 'black') =>
    Object.fromEntries(board.occupiedPoints(each).map((p) => [p === BAR ? 'bar' : p, board.count(each, p)]));
  const output = runtime.call(
    'rank',
    JSON.stringify({
      board: { x: points('white'), o: points('black') },
      player: side === 'white' ? 'x' : 'o',
      dice: dice.toData(),
      'score-moves': false,
    }),
  );
  const moves = JSON.parse(output) as { play: { from: string; to: string }[] }[];
  return moves
    .map(({ play }) =>
      play
        .map(({ from, to }) => ({
          from: from === 'bar' ? BAR : Number(from),
          to: to === 'off' ? 0 : Number(to),
        }))
        .reduce((current, step) => current.step(side, step), board)
        .key(side),
    )
    .sort();
}
