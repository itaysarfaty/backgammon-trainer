import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { DailyDrill, Decision, DrillCard, FinishedGame, TrainingData } from '../application/records';
import type { TrainingStorage } from '../application/training-storage';
import type { GameData } from '../domain/game';

interface Schema extends DBSchema {
  /** At most one game and one drill, each under its own fixed key. */
  activeGame: { key: string; value: GameData };
  dailyDrill: { key: string; value: DailyDrill };
  finishedGames: { key: string; value: FinishedGame };
  decisions: { key: string; value: Decision };
  cards: { key: string; value: DrillCard };
}

const ACTIVE = 'active';
const TODAY = 'today';
const STORES = ['activeGame', 'finishedGames', 'decisions', 'cards', 'dailyDrill'] as const;

export class IndexedDbStorage implements TrainingStorage {
  private constructor(private readonly database: IDBPDatabase<Schema>) {}

  /**
   * Opens the database. Later versions must add to it step by step in
   * upgrade(), never by deleting a store that holds data.
   */
  static async open(name = 'backgammon-trainer'): Promise<IndexedDbStorage> {
    const database = await openDB<Schema>(name, 1, {
      upgrade(created, oldVersion) {
        if (oldVersion < 1) {
          created.createObjectStore('activeGame');
          created.createObjectStore('finishedGames', { keyPath: 'game.id' });
          created.createObjectStore('decisions', { keyPath: 'id' });
          created.createObjectStore('cards', { keyPath: 'id' });
          created.createObjectStore('dailyDrill');
        }
      },
    });
    return new IndexedDbStorage(database);
  }

  async loadActiveGame(): Promise<GameData | null> {
    return (await this.database.get('activeGame', ACTIVE)) ?? null;
  }

  async saveActiveGame(game: GameData): Promise<void> {
    await this.database.put('activeGame', game, ACTIVE);
  }

  async recordTurn(game: GameData, decision: Decision, card: DrillCard | null): Promise<void> {
    const change = this.database.transaction(['activeGame', 'decisions', 'cards'], 'readwrite');
    await Promise.all([
      change.objectStore('activeGame').put(game, ACTIVE),
      change.objectStore('decisions').put(decision),
      card && change.objectStore('cards').put(card),
      change.done,
    ]);
  }

  async finishGame(finished: FinishedGame): Promise<void> {
    const change = this.database.transaction(['activeGame', 'finishedGames'], 'readwrite');
    await Promise.all([
      change.objectStore('finishedGames').put(finished),
      change.objectStore('activeGame').delete(ACTIVE),
      change.done,
    ]);
  }

  listFinishedGames(): Promise<readonly FinishedGame[]> {
    return this.database.getAll('finishedGames');
  }

  async loadDecision(id: string): Promise<Decision | null> {
    return (await this.database.get('decisions', id)) ?? null;
  }

  listDecisions(): Promise<readonly Decision[]> {
    return this.database.getAll('decisions');
  }

  listCards(): Promise<readonly DrillCard[]> {
    return this.database.getAll('cards');
  }

  async loadDailyDrill(): Promise<DailyDrill | null> {
    return (await this.database.get('dailyDrill', TODAY)) ?? null;
  }

  async saveDailyDrill(drill: DailyDrill): Promise<void> {
    await this.database.put('dailyDrill', drill, TODAY);
  }

  async recordAnswer(drill: DailyDrill, card: DrillCard): Promise<void> {
    const change = this.database.transaction(['dailyDrill', 'cards'], 'readwrite');
    await Promise.all([
      change.objectStore('dailyDrill').put(drill, TODAY),
      change.objectStore('cards').put(card),
      change.done,
    ]);
  }

  async saveCard(card: DrillCard): Promise<void> {
    await this.database.put('cards', card);
  }

  async readAll(): Promise<TrainingData> {
    const snapshot = this.database.transaction(STORES);
    const [activeGame, finishedGames, decisions, cards, dailyDrill] = await Promise.all([
      snapshot.objectStore('activeGame').get(ACTIVE),
      snapshot.objectStore('finishedGames').getAll(),
      snapshot.objectStore('decisions').getAll(),
      snapshot.objectStore('cards').getAll(),
      snapshot.objectStore('dailyDrill').get(TODAY),
    ]);
    return { activeGame: activeGame ?? null, finishedGames, decisions, cards, dailyDrill: dailyDrill ?? null };
  }

  async replaceAll(data: TrainingData): Promise<void> {
    const change = this.database.transaction(STORES, 'readwrite');
    await Promise.all([
      ...STORES.map((name) => change.objectStore(name).clear()),
      data.activeGame && change.objectStore('activeGame').put(data.activeGame, ACTIVE),
      ...data.finishedGames.map((finished) => change.objectStore('finishedGames').put(finished)),
      ...data.decisions.map((decision) => change.objectStore('decisions').put(decision)),
      ...data.cards.map((card) => change.objectStore('cards').put(card)),
      data.dailyDrill && change.objectStore('dailyDrill').put(data.dailyDrill, TODAY),
      change.done,
    ]);
  }
}
