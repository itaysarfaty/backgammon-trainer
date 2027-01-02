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
import { Game } from '../../src/domain/game';
import type { Play } from '../../src/domain/play';
import { hintFor } from '../../src/application/explanation';
import type { DrillCard, GradedPlay } from '../../src/application/records';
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
      // A costly mistake is asked again, with a hint.
      if (!state.position.isForced && !state.firstTry) decisions++;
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

describe('a costly mistake in a game', () => {
  type MyTurn = Extract<GameState, { phase: 'my-turn' }>;

  function myTurn(session: GameSession): MyTurn {
    const state = session.state.get();
    if (state.phase !== 'my-turn') throw new Error(`Unexpected phase ${state.phase}`);
    return state;
  }

  /** Opens a saved game at a roll where the worst play is costly, and makes that play. */
  async function makeMistake() {
    const position = whiteToPlay({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 13: 5, 8: 3, 6: 5 }, [3, 1]);
    await storage.saveActiveGame(Game.fromPosition('saved', position).toData());
    const { game, backup } = createSessions();
    await game.resume();
    const before = myTurn(game);
    expect(before.firstTry).toBeNull();
    const worst = await worstPlay(position);
    await game.confirm(worst);
    const { firstTry } = myTurn(game);
    if (!firstTry) throw new Error('No second try');
    return { game, backup, position, worst, firstTry };
  }

  /** What Progress, Review and the drills read. */
  async function readRecords() {
    return { decisions: await storage.listDecisions(), cards: await storage.listCards() };
  }

  async function expectOnlyFirstTry(firstTry: GradedPlay) {
    const { decisions, cards } = await readRecords();
    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toMatchObject({ id: 'saved:0', turnIndex: 0, ...firstTry });
    expect(cards).toHaveLength(1);
    expect(cards[0]?.cost).toBe(firstTry.loss);
  }

  it('gives a hint on the same roll, with the first try already saved', async () => {
    const { game, position, worst, firstTry } = await makeMistake();
    expect(firstTry.loss).toBeGreaterThanOrEqual(config.feedback.interruptLoss);
    expect(firstTry.played.steps).toEqual(worst.steps);
    expect(hintFor(firstTry)).toBeTruthy();
    expect(myTurn(game).position.key).toBe(position.key);
    await expectOnlyFirstTry(firstTry);
    // The game waits before the move.
    expect(await storage.loadActiveGame()).toMatchObject({ turns: [], dice: [3, 1] });
  });

  it('goes on from a second try that is good, and counts the first', async () => {
    const { game, position, firstTry } = await makeMistake();
    const best = await bestPlay(position);
    await game.confirm(best);
    expect(game.state.get()).toMatchObject({ phase: 'feedback', attempt: 'second', graded: { loss: 0 } });
    expect((await storage.loadActiveGame())?.turns).toMatchObject([{ steps: best.steps }]);
    await game.continue();
    await expectOnlyFirstTry(firstTry);
    expect((await storage.loadActiveGame())?.turns[0]?.steps).toEqual(best.steps);
  });

  it('compares a second try that is still wrong, without a third', async () => {
    const { game, position, worst, firstTry } = await makeMistake();
    const second = (await engine.rankPlays(position)).at(-2)?.play;
    if (!second) throw new Error('No other play');
    expect(second.equals(worst)).toBe(false);
    await game.confirm(second);
    const state = game.state.get();
    if (state.phase !== 'feedback') throw new Error(`Unexpected phase ${state.phase}`);
    expect(state.attempt).toBe('second');
    expect(state.graded.played.steps).toEqual(second.steps);
    expect(state.graded.loss).toBeGreaterThanOrEqual(config.feedback.interruptLoss);
    await game.continue();
    await expectOnlyFirstTry(firstTry);
  });

  it('goes on from the first move when I keep it', async () => {
    const { game, worst, firstTry } = await makeMistake();
    await game.keepFirstTry();
    expect(game.state.get()).toMatchObject({ phase: 'feedback', attempt: 'first', graded: firstTry });
    expect((await storage.loadActiveGame())?.turns).toMatchObject([{ steps: worst.steps }]);
    await game.continue();
    await expectOnlyFirstTry(firstTry);
  });

  it.each(['good', 'kept'] as const)('is still on its second try after a reload, then %s', async (choice) => {
    const { position, worst, firstTry } = await makeMistake();
    clock.day++;
    const { game } = createSessions(7);
    await game.resume();
    expect(myTurn(game).position.key).toBe(position.key);
    expect(myTurn(game).firstTry).toMatchObject(firstTry);

    const best = await bestPlay(position);
    await (choice === 'good' ? game.confirm(best) : game.keepFirstTry());
    expect(game.state.get()).toMatchObject({ phase: 'feedback', attempt: choice === 'good' ? 'second' : 'first' });
    await expectOnlyFirstTry(firstTry);
    expect((await storage.loadActiveGame())?.turns[0]?.steps).toEqual((choice === 'good' ? best : worst).steps);

    // Closed while the comparison shows, the game goes on and asks nothing again.
    const later = createSessions(8).game;
    await later.resume();
    const state = later.state.get();
    expect(['my-turn', 'cannot-move']).toContain(state.phase);
    if (state.phase === 'my-turn') expect(state.firstTry).toBeNull();
    await expectOnlyFirstTry(firstTry);
  });

  it('is still on its second try in a restored backup', async () => {
    const { backup, firstTry } = await makeMistake();
    const json = await backup.export();
    storage = await IndexedDbStorage.open(`test-${databases++}`);
    const restored = createSessions();
    await restored.backup.restore(restored.backup.parse(json));
    await restored.game.resume();
    expect(myTurn(restored.game).firstTry).toMatchObject(firstTry);
  });

  it('can be tried again when the engine fails during the second try', async () => {
    const { position, firstTry } = await makeMistake();
    const { game } = createSessions(7);
    engine.failNext = true;
    await game.resume();
    await game.confirm(await bestPlay(position));
    expect(game.state.get().phase).toBe('failed');
    await game.retry();
    expect(myTurn(game).firstTry).toMatchObject(firstTry);
    await expectOnlyFirstTry(firstTry);
  });

  it('asks for a second try only from the loss that interrupts a game', async () => {
    const { game } = createSessions();
    await game.resume();
    await game.startGame();
    const losses: number[] = [];
    game.state.subscribe(() => {
      const state = game.state.get();
      if (state.phase === 'my-turn' && state.firstTry) losses.push(state.firstTry.loss);
    });
    // Some of these plays are good, some cost a little and some a lot.
    await playToTheEnd(game, async (position) => {
      const ranked = await engine.rankPlays(position);
      const play = ranked[Math.floor(ranked.length / 3)]?.play;
      if (!play) throw new Error('No play');
      return play;
    });
    const graded = (await storage.listDecisions()).map(({ loss }) => loss);
    const byLoss = (a: number, b: number) => a - b;
    expect(losses.length).toBeGreaterThan(0);
    expect(losses.sort(byLoss)).toEqual(graded.filter((loss) => loss >= config.feedback.interruptLoss).sort(byLoss));
    expect(graded.some((loss) => loss >= config.feedback.mistakeLoss && loss < config.feedback.interruptLoss)).toBe(true);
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
    const { finishedGames, ...restored } = backup.parse(json);
    expect(finishedGames).toEqual([]);
    expect(restored).toMatchObject(await storage.loadDailyDrill().then((dailyDrill) => ({ dailyDrill, activeGame: null })));
    expect(new Map(restored.cards.map((card) => [card.id, card]))).toEqual(new Map((await storage.listCards()).map((card) => [card.id, card])));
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
