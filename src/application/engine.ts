import type { Board } from '../domain/board';
import type { Play } from '../domain/play';
import type { Position } from '../domain/position';

/**
 * The outlook for the side that made the play. Each gammon chance includes
 * backgammons, and the win chance includes every kind of win.
 */
export interface Evaluation {
  /** Expected points per game, without a doubling cube. */
  readonly equity: number;
  readonly win: number;
  readonly winGammon: number;
  readonly winBackgammon: number;
  readonly loseGammon: number;
  readonly loseBackgammon: number;
}

export interface RankedPlay {
  readonly play: Play;
  readonly evaluation: Evaluation;
  /** Whether the engine searched this play to its full depth. */
  readonly isFullDepth: boolean;
}

export interface BackgammonEngine {
  /** Loads the engine. Later calls do nothing. */
  load(): Promise<void>;
  /** Every legal play, best first. Empty when there is none. */
  rankPlays(position: Position): Promise<readonly RankedPlay[]>;
  /** The full-depth outlook for the side to move after it has reached this board. */
  evaluateResult(position: Position, result: Board): Promise<Evaluation>;
}
