import type { DailyDrill, Decision, DrillCard, FinishedGame, TrainingData } from '../../application/records';
import type {
  BackupRepository,
  DrillRepository,
  GameRepository,
  MistakeRepository,
} from '../../application/repositories';
import type { GameData } from '../../domain/game';
import { ACTIVE_GAME_KEY, DAILY_DRILL_KEY, type TrainerDatabase } from './database';

export class IndexedDbGameRepository implements GameRepository {
  constructor(private readonly database: TrainerDatabase) {}

  async loadActive(): Promise<GameData | null> {
    return (await this.database.get('activeGame', ACTIVE_GAME_KEY)) ?? null;
  }

  async saveActive(game: GameData): Promise<void> {
    await this.database.put('activeGame', game, ACTIVE_GAME_KEY);
  }

  async finish(finished: FinishedGame): Promise<void> {
    const transaction = this.database.transaction(['activeGame', 'finishedGames'], 'readwrite');
    await Promise.all([
      transaction.objectStore('finishedGames').put(finished),
      transaction.objectStore('activeGame').delete(ACTIVE_GAME_KEY),
      transaction.done,
    ]);
  }

  listFinished(): Promise<readonly FinishedGame[]> {
    return this.database.getAll('finishedGames');
  }
}

export class IndexedDbMistakeRepository implements MistakeRepository {
  constructor(private readonly database: TrainerDatabase) {}

  listDecisions(): Promise<readonly Decision[]> {
    return this.database.getAll('decisions');
  }

  listCards(): Promise<readonly DrillCard[]> {
    return this.database.getAll('cards');
  }

  async recordTurn(game: GameData, decision: Decision, card: DrillCard | null): Promise<void> {
    const transaction = this.database.transaction(['activeGame', 'decisions', 'cards'], 'readwrite');
    await Promise.all([
      transaction.objectStore('activeGame').put(game, ACTIVE_GAME_KEY),
      transaction.objectStore('decisions').put(decision),
      card && transaction.objectStore('cards').put(card),
      transaction.done,
    ]);
  }
}

export class IndexedDbDrillRepository implements DrillRepository {
  constructor(private readonly database: TrainerDatabase) {}

  async loadDaily(): Promise<DailyDrill | null> {
    return (await this.database.get('dailyDrill', DAILY_DRILL_KEY)) ?? null;
  }

  async saveDaily(drill: DailyDrill): Promise<void> {
    await this.database.put('dailyDrill', drill, DAILY_DRILL_KEY);
  }

  async recordAnswer(drill: DailyDrill, card: DrillCard): Promise<void> {
    const transaction = this.database.transaction(['dailyDrill', 'cards'], 'readwrite');
    await Promise.all([
      transaction.objectStore('dailyDrill').put(drill, DAILY_DRILL_KEY),
      transaction.objectStore('cards').put(card),
      transaction.done,
    ]);
  }
}

const ALL_STORES = ['activeGame', 'finishedGames', 'decisions', 'cards', 'dailyDrill'] as const;

export class IndexedDbBackupRepository implements BackupRepository {
  constructor(private readonly database: TrainerDatabase) {}

  async readAll(): Promise<TrainingData> {
    const transaction = this.database.transaction(ALL_STORES);
    const [activeGame, finishedGames, decisions, cards, dailyDrill] = await Promise.all([
      transaction.objectStore('activeGame').get(ACTIVE_GAME_KEY),
      transaction.objectStore('finishedGames').getAll(),
      transaction.objectStore('decisions').getAll(),
      transaction.objectStore('cards').getAll(),
      transaction.objectStore('dailyDrill').get(DAILY_DRILL_KEY),
    ]);
    return { activeGame: activeGame ?? null, finishedGames, decisions, cards, dailyDrill: dailyDrill ?? null };
  }

  async replaceAll(data: TrainingData): Promise<void> {
    const transaction = this.database.transaction(ALL_STORES, 'readwrite');
    const games = transaction.objectStore('finishedGames');
    const decisions = transaction.objectStore('decisions');
    const cards = transaction.objectStore('cards');
    await Promise.all([
      ...ALL_STORES.map((name) => transaction.objectStore(name).clear()),
      data.activeGame && transaction.objectStore('activeGame').put(data.activeGame, ACTIVE_GAME_KEY),
      ...data.finishedGames.map((finished) => games.put(finished)),
      ...data.decisions.map((decision) => decisions.put(decision)),
      ...data.cards.map((card) => cards.put(card)),
      data.dailyDrill && transaction.objectStore('dailyDrill').put(data.dailyDrill, DAILY_DRILL_KEY),
      transaction.done,
    ]);
  }
}
