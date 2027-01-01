import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { DailyDrill, Decision, DrillCard, FinishedGame } from '../../application/records';
import type { GameData } from '../../domain/game';

export interface TrainerSchema extends DBSchema {
  /** At most one game, under the key "active". */
  activeGame: { key: string; value: GameData };
  finishedGames: { key: string; value: FinishedGame };
  decisions: { key: string; value: Decision };
  cards: { key: string; value: DrillCard };
  /** At most one drill, under the key "today". */
  dailyDrill: { key: string; value: DailyDrill };
}

export type TrainerDatabase = IDBPDatabase<TrainerSchema>;

export const ACTIVE_GAME_KEY = 'active';
export const DAILY_DRILL_KEY = 'today';

/**
 * Opens the database. Later versions must add to it step by step in upgrade(),
 * never by deleting a store that holds data.
 */
export function openDatabase(name = 'backgammon-trainer'): Promise<TrainerDatabase> {
  return openDB<TrainerSchema>(name, 1, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('activeGame');
        database.createObjectStore('finishedGames', { keyPath: 'game.id' });
        database.createObjectStore('decisions', { keyPath: 'id' });
        database.createObjectStore('cards', { keyPath: 'id' });
        database.createObjectStore('dailyDrill');
      }
    },
  });
}
