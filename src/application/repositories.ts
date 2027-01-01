import type { GameData } from '../domain/game';
import type { DailyDrill, Decision, DrillCard, FinishedGame, TrainingData } from './records';

export interface GameRepository {
  loadActive(): Promise<GameData | null>;
  saveActive(game: GameData): Promise<void>;
  /** Stores a finished game and clears the active one, together. */
  finish(finished: FinishedGame): Promise<void>;
  listFinished(): Promise<readonly FinishedGame[]>;
}

export interface MistakeRepository {
  /** Every graded play from games, including good ones. */
  listDecisions(): Promise<readonly Decision[]>;
  listCards(): Promise<readonly DrillCard[]>;
  /** Stores my turn: the game after it, its grade, and a card if it was a mistake. */
  recordTurn(game: GameData, decision: Decision, card: DrillCard | null): Promise<void>;
}

export interface DrillRepository {
  loadDaily(): Promise<DailyDrill | null>;
  saveDaily(drill: DailyDrill): Promise<void>;
  /** Stores an answer: the day's progress and the rescheduled card. */
  recordAnswer(drill: DailyDrill, card: DrillCard): Promise<void>;
}

export interface BackupRepository {
  readAll(): Promise<TrainingData>;
  /** Replaces everything, or nothing if it fails. */
  replaceAll(data: TrainingData): Promise<void>;
}
