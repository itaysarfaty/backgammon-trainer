import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BackupService } from '../../src/application/backup-service';
import { DrillScheduler } from '../../src/application/drill-scheduler';
import { DrillSession } from '../../src/application/drill-session';
import { GameSession } from '../../src/application/game-session';
import { MistakeAnalyzer } from '../../src/application/mistake-analyzer';
import { VariationGenerator } from '../../src/application/variation-generator';
import { config } from '../../src/config';
import type { Play } from '../../src/domain/play';
import type { Position } from '../../src/domain/position';
import { ThemeClassifier } from '../../src/domain/theme';
import { openDatabase, type TrainerDatabase } from '../../src/infrastructure/storage/database';
import {
  IndexedDbBackupRepository,
  IndexedDbDrillRepository,
  IndexedDbGameRepository,
  IndexedDbMistakeRepository,
} from '../../src/infrastructure/storage/repositories';
import { FakeClock, FakeEngine } from '../support/fakes';
import { SeededRandom } from '../support/seeded-random';

let databases = 0;
let database: TrainerDatabase;
let engine: FakeEngine;
let clock: FakeClock;

beforeEach(async () => {
  database = await openDatabase(`test-${databases++}`);
  engine = new FakeEngine();
  clock = new FakeClock();
});

/** Wires up the services as the app does, over the same database each time. */
function createSessions(seed = 1) {
  const classifier = new ThemeClassifier();
  const random = new SeededRandom(seed);
  const analyzer = new MistakeAnalyzer(engine, classifier);
  const scheduler = new DrillScheduler(classifier, random);
  const games = new IndexedDbGameRepository(database);
  const mistakes = new IndexedDbMistakeRepository(database);
  const drills = new IndexedDbDrillRepository(database);
  const variations = new VariationGenerator(engine, classifier, random);
  const newId = () => `game-${seed}`;
  const wait = () => Promise.resolve();
  return {
    games,
    mistakes,
    drills,
    backup: new BackupService(new IndexedDbBackupRepository(database)),
    game: new GameSession({ engine, analyzer, scheduler, games, mistakes, random, clock, newId, wait }),
    drill: new DrillSession({ engine, analyzer, scheduler, variations, mistakes, drills, clock }),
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
    const { game, games, mistakes } = createSessions();
    await game.resume();
    await game.startGame();
    const { decisions, interruptions } = await playToTheEnd(game, worstPlay);

    const graded = await mistakes.listDecisions();
    expect(graded).toHaveLength(decisions);
    expect(interruptions).toBe(graded.filter(({ loss }) => loss >= 0.1).length);
    expect(interruptions).toBeGreaterThan(0);
    const mistakeIds = new Set((await mistakes.listCards()).map(({ id }) => id));
    expect(mistakeIds.size).toBeGreaterThan(0);
    expect(await games.loadActive()).toBeNull();
    expect(await games.listFinished()).toHaveLength(1);
  });

  it('is never interrupted when I find the best plays', async () => {
    const { game, mistakes } = createSessions(2);
    await game.resume();
    await game.startGame();
    expect((await playToTheEnd(game, bestPlay)).interruptions).toBe(0);
    expect(await mistakes.listCards()).toEqual([]);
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
    const { game, mistakes } = createSessions(4);
    await game.resume();
    engine.failNext = true;
    await game.startGame();
    let state = game.state.get();
    if (state.phase === 'my-turn') {
      await game.confirm(await bestPlay(state.position));
      state = game.state.get();
    }
    expect(state).toEqual({ phase: 'failed', message: 'The engine stopped' });
    expect(await mistakes.listDecisions()).toEqual([]);
    await game.retry();
    expect(['my-turn', 'cannot-move']).toContain(game.state.get().phase);
  });
});

describe('the daily drill', () => {
  async function answerAll(session: DrillSession, choose: (position: Position) => Promise<Play>) {
    for (;;) {
      const state = session.state.get();
      if (state.phase === 'done') return state;
      if (state.phase !== 'question') throw new Error(`Stuck in phase ${state.phase}`);
      await session.answer(await choose(state.position));
      expect(session.state.get().phase).toBe('answer');
      session.next();
    }
  }

  it('asks ten positions once a day and repeats the missed ones', async () => {
    const { drill, mistakes } = createSessions();
    await drill.open();
    const day = await answerAll(drill, worstPlay);
    expect(day.drill.items).toHaveLength(10);
    const missed = day.drill.items.filter(({ loss }) => (loss ?? 0) >= 0.05);
    expect(day.correct).toBe(10 - missed.length);
    expect((await mistakes.listCards()).filter(({ schedule }) => schedule)).toHaveLength(missed.length);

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
    const { game, drill, drills } = createSessions();
    await game.resume();
    await game.startGame();
    await playToTheEnd(game, worstPlay);
    clock.day++;
    await drill.open();
    await expect
      .poll(async () => (await drills.loadDaily())?.items.some(({ card }) => card.source === 'variation'))
      .toBe(true);
    expect((await answerAll(drill, bestPlay)).drill.items).toHaveLength(10);
  });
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

    database = await openDatabase(`test-${databases++}`);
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
});
