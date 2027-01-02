import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackupService } from '../../src/application/backup-service';
import { type DrillStorage, replayStorage } from '../../src/application/drill-replay';
import { DrillScheduler } from '../../src/application/drill-scheduler';
import { DrillSession, summarizeDrill } from '../../src/application/drill-session';
import { countHits, GameSession, type GameState } from '../../src/application/game-session';
import { MistakeAnalyzer } from '../../src/application/mistake-analyzer';
import { loadStarterSet } from '../../src/application/starter-set';
import { VariationGenerator } from '../../src/application/variation-generator';
import { config } from '../../src/config';
import { Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import type { Play } from '../../src/domain/play';
import type { DrillCard } from '../../src/application/records';
import { Position } from '../../src/domain/position';
import { ThemeClassifier } from '../../src/domain/theme';
import { IndexedDbStorage } from '../../src/infrastructure/indexed-db-storage';
import { FakeClock, FakeEngine } from '../support/fakes';
import { whiteToPlay } from '../support/positions';
import { SeededRandom } from '../support/seeded-random';

let databases = 0;
let storage: IndexedDbStorage;
let engine: FakeEngine;
let clock: FakeClock;

beforeEach(async () => {
  storage = await IndexedDbStorage.open(`test-${databases++}`);
  engine = new FakeEngine();
  clock = new FakeClock();
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Wires up the services as the app does, over the same database each time. */
function createSessions(seed = 1, drillStorage: DrillStorage = storage) {
  const classifier = new ThemeClassifier();
  const random = new SeededRandom(seed);
  const analyzer = new MistakeAnalyzer(engine, classifier);
  const scheduler = new DrillScheduler(classifier, random, loadStarterSet());
  const variations = new VariationGenerator(engine, classifier, random);
  const newId = () => `game-${seed}`;
  const wait = () => Promise.resolve();
  return {
    backup: new BackupService(storage),
    game: new GameSession({ engine, analyzer, scheduler, storage, random, clock, newId, wait }),
    drill: new DrillSession({ analyzer, scheduler, variations, storage: drillStorage, clock }),
  };
}

async function bestPlay(position: Position): Promise<Play> {
  const [best] = await engine.rankPlays(position);
  if (!best) throw new Error('No play');
  return best.play;
}

async function worstPlay(position: Position): Promise<Play> {
  const worst = (await engine.rankPlays(position)).at(-1);
  if (!worst) throw new Error('No play');
  return worst.play;
}

/** Plays until the game ends, and counts the decisions and interruptions. */
async function playToTheEnd(session: GameSession, choose: (position: Position) => Promise<Play>) {
  let decisions = 0;
  let interruptions = 0;
  for (;;) {
    const state = session.state.get();
    if (state.phase === 'my-turn') {
      if (!state.position.isForced) decisions++;
      await session.confirm(await choose(state.position));
    } else if (state.phase === 'cannot-move') await session.pass();
    else if (state.phase === 'feedback') {
      expect(state.graded.loss).toBeGreaterThanOrEqual(config.feedback.interruptLoss);
      interruptions++;
      await session.continue();
    } else if (state.phase === 'finished') return { decisions, interruptions, game: state.game };
    else throw new Error(`Stuck in phase ${state.phase}`);
  }
}

describe('a game', () => {
  it('plays to the end and grades every decision that was not forced', async () => {
    const { game } = createSessions();
    await game.resume();
    await game.startGame();
    const { decisions, interruptions } = await playToTheEnd(game, worstPlay);

    const graded = await storage.listDecisions();
    expect(graded).toHaveLength(decisions);
    expect(interruptions).toBe(graded.filter(({ loss }) => loss >= 0.1).length);
    expect(interruptions).toBeGreaterThan(0);
    const mistakeIds = new Set((await storage.listCards()).map(({ id }) => id));
    expect(mistakeIds.size).toBeGreaterThan(0);
    expect(await storage.loadActiveGame()).toBeNull();
    expect(await storage.listFinishedGames()).toHaveLength(1);
  });

  it('is never interrupted when I find the best plays', async () => {
    const { game } = createSessions(2);
    await game.resume();
    await game.startGame();
    expect((await playToTheEnd(game, bestPlay)).interruptions).toBe(0);
    expect(await storage.listCards()).toEqual([]);
  });

  it("shows the computer's roll, then each of its checkers, up to the board I play from", async () => {
    const { game } = createSessions();
    const seen: GameState[] = [];
    game.state.subscribe(() => seen.push(game.state.get()));
    await game.resume();
    await game.startGame();
    await playToTheEnd(game, worstPlay);

    let hits = 0;
    let moves = 0;
    for (const [index, state] of seen.entries()) {
      const next = seen[index + 1];
      if (state.phase === 'engine-roll' && state.canMove) expect(next?.phase).not.toBe('my-turn');
      if (state.phase !== 'engine-move') continue;
      moves++;
      hits += countHits(state.move.before, state.move.after);
      const shown = next?.phase === 'engine-move' ? next.move.before : next && 'game' in next ? next.game.board : null;
      expect(shown?.equals(state.move.after)).toBe(true);
    }
    expect(moves).toBeGreaterThan(20);
    expect(hits).toBeGreaterThan(0);
  });

  it('resumes with the same roll after a reload', async () => {
    const before = createSessions(3).game;
    await before.resume();
    await before.startGame();
    const state = before.state.get();
    if (state.phase !== 'my-turn') throw new Error(`Unexpected phase ${state.phase}`);

    const after = createSessions(99).game;
    await after.resume();
    const resumed = after.state.get();
    expect(resumed.phase === 'my-turn' && resumed.position.key).toBe(state.position.key);
  });

  it('can be retried after the engine fails, without losing the turn', async () => {
    const { game } = createSessions(4);
    await game.resume();
    engine.failNext = true;
    await game.startGame();
    let state = game.state.get();
    if (state.phase === 'my-turn') {
      await game.confirm(await bestPlay(state.position));
      state = game.state.get();
    }
    expect(state).toEqual({ phase: 'failed', message: 'The engine stopped' });
    expect(await storage.listDecisions()).toEqual([]);
    await game.retry();
    expect(['my-turn', 'cannot-move']).toContain(game.state.get().phase);
  });
});

describe('the daily drill', () => {
  it('can be replayed from its start without changing anything that is stored', async () => {
    const { drill } = createSessions();
    await drill.open();
    const { items } = (await answerAll(drill, worstPlay)).drill;
    const before = await storage.readAll();

    const replay = createSessions(2, replayStorage(storage)).drill;
    await replay.open();
    expect(replay.state.get()).toMatchObject({ phase: 'question', index: 0, attempt: 'first' });
    const replayed = (await answerAll(replay, bestPlay)).drill;
    expect(summarizeDrill(replayed)).toMatchObject({ correct: 10, missed: 0 });
    expect(replayed.items.map(({ card }) => card.id)).toEqual(items.map(({ card }) => card.id));
    expect(await storage.readAll()).toEqual(before);
  });

  async function answerAll(session: DrillSession, choose: (position: Position) => Promise<Play>) {
    for (;;) {
      const state = session.state.get();
      if (state.phase === 'done') return state;
      if (state.phase !== 'question') throw new Error(`Stuck in phase ${state.phase}`);
      await session.answer(await choose(state.position));
      // A wrong first try is asked again, with a hint.
      if (session.state.get().phase === 'answer') session.next();
    }
  }

  it('asks ten positions once a day and repeats the missed ones', async () => {
    const { drill } = createSessions();
    await drill.open();
    const day = await answerAll(drill, worstPlay);
    expect(day.drill.items).toHaveLength(10);
    const missed = day.drill.items.filter(({ loss }) => (loss ?? 0) >= 0.05);
    expect(missed.length).toBeGreaterThan(0);
    expect(summarizeDrill(day.drill)).toEqual({
      correct: 10 - missed.length,
      missed: missed.length,
      repeated: missed.length,
      fixed: 0,
    });
    expect((await storage.listCards()).filter(({ schedule }) => schedule)).toHaveLength(missed.length);

    await drill.open();
    expect(drill.state.get().phase).toBe('done');
    clock.day++;
    await drill.open();
    const next = drill.state.get();
    if (next.phase !== 'question') throw new Error('No question');
    const missedIds = missed.map(({ card }) => card.id).sort();
    const repeatedIds = next.drill.items.slice(0, missed.length).map(({ card }) => card.id);
    expect(repeatedIds.sort()).toEqual(missedIds);
  });

  it('gives a hint and a second try before it shows the best move', async () => {
    const { drill } = createSessions();
    await drill.open();
    const question = drill.state.get();
    if (question.phase !== 'question') throw new Error('No question');
    expect(question).toMatchObject({ attempt: 'first', hint: null });

    await drill.answer(await worstPlay(question.position));
    const retry = drill.state.get();
    if (retry.phase !== 'question') throw new Error('No second try');
    expect(retry).toMatchObject({ attempt: 'second', index: question.index });
    expect(retry.hint).toBeTruthy();

    await drill.answer(await bestPlay(retry.position));
    expect(drill.state.get()).toMatchObject({ phase: 'answer', attempt: 'second', graded: { loss: 0 } });
    // The first try is the one that counts.
    const saved = await storage.loadDailyDrill();
    expect(saved?.items[question.index]?.loss).toBeGreaterThanOrEqual(config.feedback.mistakeLoss);
    expect((await storage.listCards())[0]?.schedule).toEqual({ stage: 0, dueDay: clock.day + 1 });
  });

  it('asks the missed ones once more at the end, and remembers that after a reload', async () => {
    const first = createSessions().drill;
    await first.open();
    let missed = 0;
    for (;;) {
      const state = first.state.get();
      if (state.phase !== 'question' || state.attempt === 'repeat') break;
      const isSecond = state.attempt === 'second';
      if (isSecond) missed++;
      await first.answer(await (isSecond ? bestPlay : worstPlay)(state.position));
      if (first.state.get().phase === 'answer') first.next();
    }
    expect(missed).toBeGreaterThan(1);

    const second = createSessions(50).drill;
    await second.open();
    for (let repeat = 0; repeat < missed; repeat++) {
      const state = second.state.get();
      if (state.phase !== 'question') throw new Error('No repeat');
      expect(state).toMatchObject({ attempt: 'repeat', hint: null });
      await second.answer(await (repeat === 0 ? worstPlay : bestPlay)(state.position));
      expect(second.state.get().phase).toBe('answer');
      second.next();
    }
    const done = second.state.get();
    if (done.phase !== 'done') throw new Error('Not done');
    expect(summarizeDrill(done.drill)).toMatchObject({ missed, repeated: missed, fixed: missed - 1 });
    const cards = (await storage.listCards()).filter(({ schedule }) => schedule);
    expect(cards.every(({ schedule }) => schedule?.stage === 0)).toBe(true);
  });

  it('continues where I left off after a reload', async () => {
    const first = createSessions().drill;
    await first.open();
    const state = first.state.get();
    if (state.phase !== 'question') throw new Error('No question');
    await first.answer(await bestPlay(state.position));

    const second = createSessions(50).drill;
    await second.open();
    const resumed = second.state.get();
    expect(resumed.phase === 'question' && resumed.index).toBe(1);
  });

  it('adds labeled variations of my mistakes', async () => {
    const { game, drill } = createSessions();
    await game.resume();
    await game.startGame();
    await playToTheEnd(game, worstPlay);
    clock.day++;
    await drill.open();
    await expect
      .poll(async () => (await storage.loadDailyDrill())?.items.some(({ card }) => card.source === 'variation'))
      .toBe(true);
    expect((await answerAll(drill, bestPlay)).drill.items).toHaveLength(10);
  });
});

describe('a position that I got right before', () => {
  const withRoll = (...dice: [number, number]) =>
    whiteToPlay({ 20: 2, 13: 4, 8: 3, 6: 6 }, { 13: 3, 8: 3, 6: 5, 4: 2, 3: 2 }, dice);
  const fixed: DrillCard[] = [withRoll(6, 4), withRoll(5, 2)].map((position) => {
    return {
      id: position.key,
      position: position.toData(),
      theme: 'holding',
      source: 'mistake',
      schedule: { stage: 1, dueDay: 20_000 },
      lastSeenDay: null,
    };
  });

  /** Opens a drill with the two cards above, after it has looked for new boards. */
  async function openWithFixed() {
    await storage.replaceAll({ ...(await storage.readAll()), cards: fixed });
    vi.spyOn(VariationGenerator.prototype, 'generate')
      .mockResolvedValueOnce(withRoll(6, 2))
      .mockResolvedValueOnce(withRoll(4, 3));
    const { drill, backup } = createSessions();
    await drill.open();
    await expect
      .poll(async () => (await storage.loadDailyDrill())?.items.filter(({ variant }) => variant).length)
      .toBe(2);
    return { drill, backup };
  }

  it('comes back on a new board, and keeps its own schedule', async () => {
    const { drill, backup } = await openWithFixed();
    for (;;) {
      const state = drill.state.get();
      if (state.phase !== 'question') break;
      const item = state.drill.items[state.index];
      if (item?.variant) {
        expect(state.position.key).toBe(Position.fromData(item.variant).key);
        expect(state.position.key).not.toBe(item.card.id);
      }
      await drill.answer(await bestPlay(state.position));
      drill.next();
    }
    expect(drill.state.get().phase).toBe('done');
    const cards = (await storage.listCards()).filter(({ source }) => source === 'mistake');
    expect(cards.map(({ id }) => id).sort()).toEqual(fixed.map(({ id }) => id).sort());
    expect(cards.every(({ schedule }) => schedule?.stage === 2)).toBe(true);
    const json = await backup.export();
    expect(JSON.parse(JSON.stringify(backup.parse(json)))).toEqual((JSON.parse(json) as { data: unknown }).data);
  });

  it('keeps its new board after a reload', async () => {
    const before = (await openWithFixed(), await storage.loadDailyDrill());
    const { drill } = createSessions(9);
    await drill.open();
    const state = drill.state.get();
    expect(state.phase === 'question' && state.drill).toEqual(before);
  });
});

it('keeps a variation that is found while an answer is being saved', async () => {
  const { game, drill } = createSessions();
  await game.resume();
  await game.startGame();
  await playToTheEnd(game, worstPlay);
  clock.day++;
  const found = Promise.withResolvers<Position | null>();
  const other = new Position(Board.initial(), 'black', new Dice(6, 6));
  vi.spyOn(VariationGenerator.prototype, 'generate').mockReturnValueOnce(found.promise).mockResolvedValue(null);
  await drill.open();
  const question = drill.state.get();
  if (question.phase !== 'question') throw new Error('No question');

  const listCards = storage.listCards.bind(storage);
  vi.spyOn(storage, 'listCards').mockImplementationOnce(async () => {
    found.resolve(other);
    await new Promise((resolve) => setTimeout(resolve, 20));
    return listCards();
  });
  await drill.answer(await bestPlay(question.position));
  const saved = await storage.loadDailyDrill();
  expect(saved?.items[0]?.loss).not.toBeNull();
  expect(saved?.items.at(-1)?.card.source).toBe('variation');
});

describe('backups', () => {
  it('restore everything into an empty database', async () => {
    const { game, drill, backup } = createSessions();
    await game.resume();
    await game.startGame();
    await playToTheEnd(game, worstPlay);
    await game.startGame();
    await drill.open();
    const json = await backup.export();

    storage = await IndexedDbStorage.open(`test-${databases++}`);
    const restored = createSessions().backup;
    await restored.restore(restored.parse(json));
    expect(JSON.parse(await restored.export())).toEqual(JSON.parse(json));
  });

  it.each([
    ['text that is not JSON', 'hello'],
    ['another format', '{"format":"other"}'],
    ['a newer version', '{"format":"backgammon-trainer","version":2,"data":{}}'],
  ])('reject %s', (_name, json) => {
    expect(() => createSessions().backup.parse(json)).toThrow();
  });

  it('reject impossible positions and games', async () => {
    const { game, backup } = createSessions();
    await game.resume();
    await game.startGame();
    const json = await backup.export();
    expect(() => backup.parse(json)).not.toThrow();
    expect(() => backup.parse(json.replace('"white":[0,', '"white":[1,'))).toThrow('Impossible game');
  });

  it('reject plays that could not be shown', async () => {
    const { game, backup } = createSessions();
    await game.resume();
    await game.startGame();
    await playToTheEnd(game, worstPlay);
    const json = await backup.export();
    expect(() => backup.parse(json)).not.toThrow();
    const broken = json.replace('"played":{"steps":[{"from":', '"played":{"steps":[{"from":2');
    expect(() => backup.parse(broken)).toThrow('Impossible play');
    expect(() => backup.parse(json.replace('"dice":[', '"dice":[9,'))).toThrow();
  });
});
