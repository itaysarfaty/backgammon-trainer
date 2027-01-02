import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';
import { adviseOn } from '../../src/application/advice';
import { BackupService } from '../../src/application/backup-service';
import { DigitReader, DigitWriter } from '../../src/application/digits';
import { reviewGames } from '../../src/application/game-review';
import { packCard, packGame, unpackCard, unpackGame } from '../../src/application/packing';
import type { Decision, DrillCard, TrainingData } from '../../src/application/records';
import { BAR, Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { LESSONS } from '../../src/domain/lesson';
import { Position } from '../../src/domain/position';
import { THEMES } from '../../src/domain/theme';
import { IndexedDbStorage } from '../../src/infrastructure/indexed-db-storage';
import { whiteToPlay } from '../support/positions';

/** A copy saved by the first version of the app: a whole game against the real engine, with its cards. */
const copy = readFileSync(new URL('../fixtures/first-version-backup.json', import.meta.url), 'utf8');
const { data } = JSON.parse(copy) as { data: TrainingData };
const [finished] = data.finishedGames;
if (!finished) throw new Error('The copy has no game');
const { decisions } = data;

/** That game as it is stored since the second version. */
const PACKED = 
  'aV0bi4z1ul9ZYqsad9BeFV36mMSvx5WfyTN8Js2GT23o2uFMpj1HY6E1YC3bkiVDPgZRrN8QlEDfe2TZxinFGxqDxrElZlBymoxPAq9ceUfgE4B/ea/Xk+PNKYoqztJazAQKMC0zweTTzpkTJG5uq25NsYe/oXAxmFw6he9Xw8PgmqtyMculewGi1g==';

const ID = finished.game.id;
const withoutTimes = (list: readonly Decision[]) => list.map((decision) => ({ ...decision, decidedAt: 0 }));
const withoutNames = (list: readonly Decision[]) => list.map((decision) => ({ ...decision, id: '', gameId: '', decidedAt: 0 }));
const byId = (cards: readonly DrillCard[]) => new Map(cards.map((card) => [card.id, card]));

describe('a packed game', () => {
  it('keeps everything but the times of single moves, in a fraction of the space', () => {
    const packed = packGame({ finished, decisions });
    if (!packed) throw new Error('Not packed');
    const game = unpackGame(packed, ID);
    expect(game.finished).toEqual(finished);
    expect(withoutTimes(game.decisions)).toEqual(withoutTimes(decisions));
    expect(packed.length * 50).toBeLessThan(JSON.stringify([finished, decisions]).length);
  });

  it('keeps the order of its moves', () => {
    const times = unpackGame(packGame({ finished, decisions }) ?? new Uint8Array(), ID).decisions.map(({ decidedAt }) => decidedAt);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    expect(new Set(times).size).toBe(times.length);
    expect(Math.max(...times)).toBeLessThanOrEqual(finished.finishedAt);
  });

  it('can still be read the way it was first stored', () => {
    // If this fails, people can no longer read the games that they have saved. Don't update the text above.
    const game = unpackGame(Buffer.from(PACKED, 'base64'), ID);
    expect(game.finished).toEqual(finished);
    expect(withoutTimes(game.decisions)).toEqual(withoutTimes(decisions));
  });

  it('keeps every theme and lesson, and a loss that is not the difference of the equities', () => {
    const names = [...THEMES.map((theme) => ({ theme })), ...LESSONS.map((lesson) => ({ lesson })), { lesson: null }, { loss: 0.123 }];
    for (const name of names) {
      const changed = decisions.map((decision, index) => (index === 1 ? { ...decision, ...name } : decision));
      const packed = packGame({ finished, decisions: changed });
      expect(packed && withoutTimes(unpackGame(packed, ID).decisions)).toEqual(withoutTimes(changed));
    }
  });

  it('keeps a grade without a lesson field, and a first try that the game did not go on with', () => {
    const changed = decisions.map((decision) => {
      const older = { ...decision };
      delete older.lesson;
      const play = new Position(Board.fromData(decision.position.board), 'white', new Dice(...decision.position.dice)).legalPlays().at(-1);
      return play ? { ...older, played: { ...older.played, steps: play.steps } } : older;
    });
    const packed = packGame({ finished, decisions: changed });
    expect(packed && withoutTimes(unpackGame(packed, ID).decisions)).toEqual(withoutTimes(changed));
  });

  it('is refused when something would be lost', () => {
    const [first, ...rest] = decisions;
    if (!first) throw new Error('No decisions');
    const finer = { ...first, played: { ...first.played, evaluation: { ...first.played.evaluation, win: 0.12345 } } };
    expect(packGame({ finished, decisions: [finer, ...rest] })).toBeNull();
    expect(packGame({ finished: { ...finished, game: { ...finished.game, turns: finished.game.turns.slice(0, -1) } }, decisions })).toBeNull();
  });
});

describe('a packed card', () => {
  const position = whiteToPlay({ [BAR]: 2, 6: 5, 1: 3 }, { [BAR]: 1, 20: 4, 3: 10 }, [5, 5]).toData();
  const id = Position.fromData(position).key;
  const plain: DrillCard = { id, position, theme: 'other', source: 'opening', schedule: null, lastSeenDay: null };

  it.each<DrillCard>([
    plain,
    { ...plain, source: 'starter', lesson: null, lastSeenDay: 0 },
    { ...plain, source: 'variation', lesson: 'run', schedule: { stage: 4, dueDay: 20_490 }, lastSeenDay: 20_460, cost: 0 },
    { ...plain, source: 'mistake', schedule: { stage: 0, dueDay: 1 }, cost: 3.217 },
  ])('keeps everything', (card) => {
    const packed = packCard(card);
    expect(packed && unpackCard(packed)).toEqual(card);
  });
});

describe('numbers in digits', () => {
  it('come back the same', () => {
    const writer = new DigitWriter();
    const values = [0, 1, 2, 3, 1000, 8191];
    for (const value of values) {
      writer.putSmall(value);
      writer.putSigned(-value);
    }
    writer.put(2 ** 24 - 1, 2 ** 24);
    writer.put(0, 5);
    const reader = new DigitReader(writer.toBytes());
    for (const value of values) expect([reader.getSmall(), reader.getSigned() + value]).toEqual([value, 0]);
    expect([reader.get(2 ** 24), reader.get(5)]).toEqual([2 ** 24 - 1, 0]);
  });
});

describe('data from the first version', () => {
  const odd = { game: { ...finished.game, id: 'odd', turns: finished.game.turns.slice(0, 3) }, finishedAt: 5 };
  const unfinished = decisions.slice(0, 1).map((decision) => ({ ...decision, id: 'now:0', gameId: 'now' }));

  async function saveFirstVersion(name: string): Promise<void> {
    const database = await openDB(name, 1, {
      upgrade(created) {
        created.createObjectStore('activeGame');
        created.createObjectStore('finishedGames', { keyPath: 'game.id' });
        created.createObjectStore('decisions', { keyPath: 'id' });
        created.createObjectStore('cards', { keyPath: 'id' });
        created.createObjectStore('dailyDrill');
      },
    });
    for (const game of [finished, odd]) await database.put('finishedGames', game);
    for (const decision of [...decisions, ...unfinished]) await database.put('decisions', decision);
    for (const card of data.cards) await database.put('cards', card);
    database.close();
  }

  it('is packed when the app opens, and nothing is lost', async () => {
    await saveFirstVersion('first');
    const storage = await IndexedDbStorage.open('first');
    const all = await storage.readAll();
    expect(all.finishedGames.map(({ game, ...rest }) => ({ ...rest, game: { ...game, id: '' } }))).toEqual(
      [finished, odd].map(({ game, ...rest }) => ({ ...rest, game: { ...game, id: '' } })),
    );
    expect(withoutNames(all.decisions)).toEqual(withoutNames([...decisions, ...unfinished]));
    expect(await storage.loadDecision('now:0')).toEqual(unfinished[0]);
    expect(byId(all.cards)).toEqual(byId(data.cards));
    const again = await (await IndexedDbStorage.open('first')).readAll();
    expect(again).toEqual(all);

    const raw = await openDB('first');
    expect(await raw.count('games')).toBe(1);
    expect(await raw.getAll('finishedGames')).toEqual([odd]);
    expect(await raw.count('decisions')).toBe(1);
    expect(await raw.count('cards')).toBe(0);
    raw.close();
  });

  it('can be restored from an old copy, and saved as a small one', async () => {
    const storage = await IndexedDbStorage.open('restored');
    const backup = new BackupService(storage);
    await backup.restore(backup.parse(copy));
    const small = await backup.export();
    expect(small.length * 20).toBeLessThan(copy.length);
    const back = backup.parse(small);
    expect(withoutNames(back.decisions)).toEqual(withoutNames(decisions));
    expect(byId(back.cards)).toEqual(byId(data.cards));
    const { skills, next } = adviseOn(decisions);
    expect(adviseOn(back.decisions)).toMatchObject({ skills, next });
    const shown = (games: TrainingData) =>
      reviewGames(games.finishedGames, games.decisions).map(({ result, summary, worst }) => ({ result, summary, worst: withoutNames(worst) }));
    expect(shown(back)).toEqual(shown(data));
  });

  it('is refused when a small copy is damaged', async () => {
    const backup = new BackupService(await IndexedDbStorage.open('damaged'));
    await backup.restore(backup.parse(copy));
    const content = JSON.parse(await backup.export()) as { games: string[] };
    const damaged = JSON.stringify({ ...content, games: ['AAAA'] });
    expect(() => backup.parse(damaged)).toThrow('This is not a usable backup');
  });
});

it('replaces a card that could not be packed by one that can', async () => {
  const storage = await IndexedDbStorage.open('cards');
  const [card] = data.cards;
  if (!card) throw new Error('No card');
  await storage.saveCard({ ...card, schedule: { stage: 99, dueDay: 1 } });
  await storage.saveCard(card);
  expect(await storage.listCards()).toEqual([card]);
});
