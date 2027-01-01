import { Board, type PointCounts } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { formatPlay } from '../../src/domain/play';
import { Position } from '../../src/domain/position';

/** Fifteen black checkers parked on black's 1 point, which is white's 24 point. */
export const PARKED: PointCounts = { 1: 15 };

export function whiteToPlay(white: PointCounts, black: PointCounts, dice: [number, number]): Position {
  return new Position(Board.of(white, black), 'white', new Dice(...dice));
}

/** The notation of every legal play, sorted. */
export function notations(position: Position): string[] {
  return position
    .legalPlays()
    .map((play) => formatPlay(position.board, position.side, play.steps))
    .sort();
}

export function findPlay(position: Position, notation: string) {
  const play = position
    .legalPlays()
    .find((candidate) => formatPlay(position.board, position.side, candidate.steps) === notation);
  if (!play) throw new Error(`${notation} is not among: ${notations(position).join(', ')}`);
  return play;
}
