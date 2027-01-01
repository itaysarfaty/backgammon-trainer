import { countHits } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import { OFF, opposite } from '../../domain/board';
import type { Game } from '../../domain/game';
import { checkerMoves } from '../../domain/play';

/** Where the computer's checkers left and landed, in my point numbers. A point is listed once per checker. */
export interface Trail {
  readonly left: readonly number[];
  readonly landed: readonly number[];
  /** How many of my checkers were hit. */
  readonly hits: number;
}

export const NO_TRAIL: Trail = { left: [], landed: [], hits: 0 };

/** What the computer did in the last turn. Empty after a turn of mine. */
export function trailOf(game: Game): Trail {
  const turn = game.lastTurn;
  if (!turn || turn.side === MY_SIDE) return NO_TRAIL;
  const moves = checkerMoves(turn.steps);
  return {
    left: moves.map(({ from }) => opposite(from)),
    landed: moves.filter(({ to }) => to !== OFF).map(({ to }) => opposite(to)),
    hits: countHits(game.boardBeforeLastTurn, game.board),
  };
}
