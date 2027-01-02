import { type DBSchema, type IDBPDatabase, type IDBPTransaction, openDB, type StoreNames } from 'idb';
import { type PackedData, packData } from '../application/packed-data';
import { type GameRecord, type Packed, packCard, unpackCard, unpackGame } from '../application/packing';
import type { DailyDrill, Decision, DrillCard, FinishedGame, TrainingData } from '../application/records';
import type { TrainingStorage } from '../application/training-storage';
import type { GameData } from '../domain/game';

interface Schema extends DBSchema {
  /** At most one game and one drill, each under its own fixed key. */
  activeGame: { key: string; value: GameData };
  dailyDrill: { key: string; value: DailyDrill };
  /** Finished games with their grades, packed. */
  games: { key: number; value: Packed };
  /** Cards without their position, which is the key. */
  packedCards: { key: Packed; value: Packed };
  /** Grades of the active game. This and the two below also hold what can't be packed. */
  decisions: { key: string; value: Decision };
  finishedGames: { key: string; value: FinishedGame };
  cards: { key: string; value: DrillCard };
}

const ACTIVE = 'active';
const TODAY = 'today';
type Store = StoreNames<Schema>;
const STORES: Store[] = ['activeGame', 'dailyDrill', 'games', 'packedCards', 'decisions', 'finishedGames', 'cards'];

export class IndexedDbStorage implements TrainingStorage {
  /** Packed games never change, so each is unpacked only once. */
  private readonly unpacked = new Map<number, GameRecord>();

  private constructor(private readonly database: IDBPDatabase<Schema>) {}

  /**
   * Opens the database. Later versions must change it step by step in
   * upgrade(), and may remove a record only together with saving its replacement.
   * An older version of the app that is still open elsewhere holds up an upgrade.
   */
  static async open(name = 'backgammon-trainer', onHeldUp?: () => void): Promise<IndexedDbStorage> {
    const database = await openDB<Schema>(name, 2, {
      upgrade(created, oldVersion, _newVersion, change) {
        if (oldVersion < 1) {
          created.createObjectStore('activeGame');
          created.createObjectStore('finishedGames', { keyPath: 'game.id' });
          created.createObjectStore('decisions', { keyPath: 'id' });
          created.createObjectStore('cards', { keyPath: 'id' });
          created.createObjectStore('dailyDrill');
        }
        if (oldVersion < 2) {
          created.createObjectStore('games', { autoIncrement: true });
          created.createObjectStore('packedCards');
          // A failed request undoes the whole upgrade. Any other failure leaves the records as they are, still readable.
          packStored(change).catch(() => undefined);
        }
      },
      blocked: () => onHeldUp?.(),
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
    const change = this.change(['activeGame', 'decisions', 'packedCards', 'cards']);
    await Promise.all([
      change.objectStore('activeGame').put(game, ACTIVE),
      change.objectStore('decisions').put(decision),
      ...(card ? putCard(change, card) : []),
      change.done,
    ]);
  }

  async finishGame(finished: FinishedGame): Promise<void> {
    const change = this.change(['activeGame', 'games', 'packedCards', 'decisions', 'finishedGames', 'cards']);
    const graded = await change.objectStore('decisions').getAll();
    const decisions = graded.filter(({ gameId }) => gameId === finished.game.id);
    await Promise.all([
      ...decisions.map(({ id }) => change.objectStore('decisions').delete(id)),
      ...putPacked(change, packData({ finishedGames: [finished], decisions, cards: [] })),
      change.objectStore('activeGame').delete(ACTIVE),
      change.done,
    ]);
  }

  async listFinishedGames(): Promise<readonly FinishedGame[]> {
    const snapshot = this.snapshot(['games', 'finishedGames']);
    const [games, others] = await Promise.all([this.readGames(snapshot), snapshot.objectStore('finishedGames').getAll()]);
    return [...games.map(({ finished }) => finished), ...others];
  }

  async loadDecision(id: string): Promise<Decision | null> {
    return (await this.database.get('decisions', id)) ?? null;
  }

  async listDecisions(): Promise<readonly Decision[]> {
    const snapshot = this.snapshot(['games', 'decisions']);
    const [games, others] = await Promise.all([this.readGames(snapshot), snapshot.objectStore('decisions').getAll()]);
    return [...games.flatMap(({ decisions }) => decisions), ...others];
  }

  listCards(): Promise<readonly DrillCard[]> {
    return readCards(this.snapshot(['packedCards', 'cards']));
  }

  async loadDailyDrill(): Promise<DailyDrill | null> {
    return (await this.database.get('dailyDrill', TODAY)) ?? null;
  }

  async saveDailyDrill(drill: DailyDrill): Promise<void> {
    await this.database.put('dailyDrill', drill, TODAY);
  }

  async recordAnswer(drill: DailyDrill, card: DrillCard): Promise<void> {
    const change = this.change(['dailyDrill', 'packedCards', 'cards']);
    await Promise.all([change.objectStore('dailyDrill').put(drill, TODAY), ...putCard(change, card), change.done]);
  }

  async saveCard(card: DrillCard): Promise<void> {
    const change = this.change(['packedCards', 'cards']);
    await Promise.all([...putCard(change, card), change.done]);
  }

  async readAll(): Promise<TrainingData> {
    const snapshot = this.snapshot(STORES);
    const [activeGame, games, finishedGames, decisions, cards, dailyDrill] = await Promise.all([
      snapshot.objectStore('activeGame').get(ACTIVE),
      this.readGames(snapshot),
      snapshot.objectStore('finishedGames').getAll(),
      snapshot.objectStore('decisions').getAll(),
      readCards(snapshot),
      snapshot.objectStore('dailyDrill').get(TODAY),
    ]);
    return {
      activeGame: activeGame ?? null,
      finishedGames: [...games.map(({ finished }) => finished), ...finishedGames],
      decisions: [...games.flatMap((game) => game.decisions), ...decisions],
      cards,
      dailyDrill: dailyDrill ?? null,
    };
  }

  async replaceAll(data: TrainingData): Promise<void> {
    const packed = packData(data);
    const change = this.change(STORES);
    await Promise.all([
      ...STORES.map((name) => change.objectStore(name).clear()),
      data.activeGame && change.objectStore('activeGame').put(data.activeGame, ACTIVE),
      ...putPacked(change, packed),
      data.dailyDrill && change.objectStore('dailyDrill').put(data.dailyDrill, TODAY),
      change.done,
    ]);
  }

  private snapshot(stores: Store[]) {
    return this.database.transaction(stores);
  }

  private change(stores: Store[]) {
    return this.database.transaction(stores, 'readwrite');
  }

  private async readGames(snapshot: Transaction<'readonly'>): Promise<GameRecord[]> {
    const games = snapshot.objectStore('games');
    const [keys, packed] = await Promise.all([games.getAllKeys(), games.getAll()]);
    return keys.map((key, index) => {
      const known = this.unpacked.get(key);
      if (known) return known;
      const game = unpackGame(packed[index] ?? new Uint8Array(), `game-${key}`);
      this.unpacked.set(key, game);
      return game;
    });
  }
}

/** A transaction over some of the stores. The caller names all those that it uses. */
type Transaction<Mode extends IDBTransactionMode> = Pick<IDBPTransaction<Schema, Store[], Mode>, 'objectStore'>;
type Change = Transaction<'readwrite'> | Transaction<'versionchange'>;

/** Replaces the records of earlier versions, all in the one transaction. */
async function packStored(change: Transaction<'versionchange'>): Promise<void> {
  const [finishedGames, decisions, cards] = await Promise.all([
    change.objectStore('finishedGames').getAll(),
    change.objectStore('decisions').getAll(),
    change.objectStore('cards').getAll(),
  ]);
  const packed = packData({ finishedGames, decisions, cards });
  await Promise.all([
    change.objectStore('finishedGames').clear(),
    change.objectStore('decisions').clear(),
    change.objectStore('cards').clear(),
    ...putPacked(change, packed),
  ]);
}

async function readCards(snapshot: Transaction<'readonly'>): Promise<DrillCard[]> {
  const packed = snapshot.objectStore('packedCards');
  const [keys, values, others] = await Promise.all([
    packed.getAllKeys(),
    packed.getAll(),
    snapshot.objectStore('cards').getAll(),
  ]);
  const cards = values.map((value, index) => unpackCard({ key: new Uint8Array(keys[index] ?? []), value }));
  return [...cards, ...others];
}

/** Saves a card in place of the one for the same position. */
function putCard(change: Change, card: DrillCard): Promise<unknown>[] {
  const packed = packCard(card);
  if (!packed) return [change.objectStore('cards').put(card)];
  return [change.objectStore('packedCards').put(packed.value, packed.key), change.objectStore('cards').delete(card.id)];
}

function putPacked(change: Change, data: PackedData): Promise<unknown>[] {
  return [
    ...data.games.map((game) => change.objectStore('games').add(game)),
    ...data.packedCards.map(({ key, value }) => change.objectStore('packedCards').put(value, key)),
    ...data.finishedGames.map((finished) => change.objectStore('finishedGames').put(finished)),
    ...data.decisions.map((decision) => change.objectStore('decisions').put(decision)),
    ...data.cards.map((card) => change.objectStore('cards').put(card)),
  ];
}
