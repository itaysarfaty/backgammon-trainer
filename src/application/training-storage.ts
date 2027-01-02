import type { GameData } from '../domain/game';
import type { DailyDrill, Decision, DrillCard, FinishedGame, TrainingData } from './records';

/** Everything kept on the device. Each call saves all of its changes, or none of them. */
export interface TrainingStorage {
  loadActiveGame(): Promise<GameData | null>;
  saveActiveGame(game: GameData): Promise<void>;
  /**
   * Stores my turn: the game, the grade, and a card if it was a mistake. The game is the one after my turn, or the
   * one before it while I can still try again.
   */
  recordTurn(game: GameData, decision: Decision, card: DrillCard | null): Promise<void>;
  /** Moves the active game to the finished ones. */
  finishGame(finished: FinishedGame): Promise<void>;
  listFinishedGames(): Promise<readonly FinishedGame[]>;
  loadDecision(id: string): Promise<Decision | null>;
  /** Every graded play from games, including good ones. */
  listDecisions(): Promise<readonly Decision[]>;

  listCards(): Promise<readonly DrillCard[]>;
  loadDailyDrill(): Promise<DailyDrill | null>;
  saveDailyDrill(drill: DailyDrill): Promise<void>;
  /** Stores an answer: the day's progress and the rescheduled card. */
  recordAnswer(drill: DailyDrill, card: DrillCard): Promise<void>;
  /** Stores the card alone, for an answer outside the daily drill. */
  saveCard(card: DrillCard): Promise<void>;

  readAll(): Promise<TrainingData>;
  replaceAll(data: TrainingData): Promise<void>;
}
