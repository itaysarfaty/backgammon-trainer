import type { Step } from '../domain/board';
import type { GameData } from '../domain/game';
import type { PositionData } from '../domain/position';
import type { Theme } from '../domain/theme';
import type { Evaluation } from './engine';

/** Plain records, as stored and exported. */

export interface EvaluatedPlay {
  readonly steps: readonly Step[];
  readonly evaluation: Evaluation;
}

/** One play of mine compared with the engine's best. */
export interface GradedPlay {
  readonly position: PositionData;
  readonly theme: Theme;
  readonly played: EvaluatedPlay;
  readonly best: EvaluatedPlay;
  /** Equity lost against the best play; never negative. */
  readonly loss: number;
}

/** A graded play from a game. */
export interface Decision extends GradedPlay {
  readonly id: string;
  readonly gameId: string;
  readonly turnIndex: number;
  readonly decidedAt: number;
}

export interface FinishedGame {
  readonly game: GameData;
  readonly finishedAt: number;
}

export type DrillSource = 'mistake' | 'opening' | 'variation';

export interface DrillSchedule {
  /** Index into the repetition intervals. */
  readonly stage: number;
  readonly dueDay: number;
}

/** A position to drill. */
export interface DrillCard {
  /** The position's key, so that the same mistake is saved only once. */
  readonly id: string;
  readonly position: PositionData;
  readonly theme: Theme;
  readonly source: DrillSource;
  /** Null until the position has been missed once. */
  readonly schedule: DrillSchedule | null;
  readonly lastSeenDay: number | null;
}

export interface DailyDrillItem {
  readonly card: DrillCard;
  /** The equity lost by my answer, or null before I answer. */
  readonly loss: number | null;
}

export interface DailyDrill {
  readonly day: number;
  readonly items: readonly DailyDrillItem[];
}

/** Everything the app stores. */
export interface TrainingData {
  readonly activeGame: GameData | null;
  readonly finishedGames: readonly FinishedGame[];
  readonly decisions: readonly Decision[];
  readonly cards: readonly DrillCard[];
  readonly dailyDrill: DailyDrill | null;
}
