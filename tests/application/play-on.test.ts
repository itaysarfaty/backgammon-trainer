import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DrillScheduler } from '../../src/application/drill-scheduler';
import { GameSession, type GameState } from '../../src/application/game-session';
import { reviewGames } from '../../src/application/game-review';
import { MistakeAnalyzer } from '../../src/application/mistake-analyzer';
import { PlayOn } from '../../src/application/play-on';
import type { Decision } from '../../src/application/records';
import { config } from '../../src/config';
import type { GameData } from '../../src/domain/game';
import { Position } from '../../src/domain/position';
import { ThemeClassifier } from '../../src/domain/theme';
import { IndexedDbStorage } from '../../src/infrastructure/indexed-db-storage';
import { FakeClock, FakeEngine } from '../support/fakes';
import { SeededRandom } from '../support/seeded-random';

let databases = 0;
let storage: IndexedDbStorage;
let engine: FakeEngine;
let real: GameSession;
let playOn: PlayOn;
let finished: GameData;
let mistake: Decision;

function createSessions(seed: number) {
  const classifier = new ThemeClassifier();
  const random = new SeededRandom(seed);
  let games = 0;
  const tools = {
    engine,
    analyzer: new MistakeAnalyzer(engine, classifier),
    scheduler: new DrillScheduler(classifier, random, []),
    random,
    clock: new FakeClock(),
    newId: () => `game-${seed}-${games++}`,
    wait: () => Promise.resolve(),
  };
  return { game: new GameSession({ ...tools, storage }), playOn: new PlayOn(tools) };
}

/** Takes one step in a game, with the best or the worst play. */
async function step(session: GameSession, how: 'best' | 'worst'): Promise<void> {
  const state = session.state.get();
  if (state.phase === 'my-turn') {
    const play = (await engine.rankPlays(state.position)).at(how === 'best' ? 0 : -1)?.play;
    if (!play) throw new Error('No play');
    await session.confirm(play);
  } else if (state.phase === 'cannot-move') await session.pass();
  else if (state.phase === 'feedback') await session.continue();
  else throw new Error(`Stuck in phase ${state.phase}`);
}

const isOver = (session: GameSession) => session.state.get().phase === 'finished';

async function settled(session: GameSession): Promise<GameState> {
  await expect.poll(() => session.state.get().phase).not.toMatch(/loading|grading|engine/);
  return session.state.get();
}

async function replay(): Promise<GameSession> {
  playOn.start(finished, mistake, 1);
  const session = playOn.current.get()?.session;
  if (!session) throw new Error('No replay');
  await settled(session);
  return session;
}

/** One finished game, and an unfinished one at its second try. */
beforeEach(async () => {
  storage = await IndexedDbStorage.open(`play-on-${databases++}`);
  engine = new FakeEngine();
  ({ game: real, playOn } = createSessions(1));
  await real.resume();
  await real.startGame();
  while (!isOver(real)) await step(real, 'worst');
  const [review] = reviewGames(await storage.listFinishedGames(), await storage.listDecisions());
  const late = (await storage.listDecisions()).filter(
    ({ loss, turnIndex }) => loss >= config.feedback.interruptLoss && turnIndex > 3,
  );
  if (!review || !late[0]) throw new Error('No mistake');
  finished = review.game;
  mistake = late[0];
  await real.startGame();
  for (;;) {
    const state = real.state.get();
    if (state.phase === 'my-turn' && state.firstTry) break;
    await step(real, 'worst');
  }
});

describe('playing on from a mistake', () => {
  it('starts at the same board and roll, with the turns that led there', async () => {
    const state = (await replay()).state.get();
    if (state.phase !== 'my-turn') throw new Error(`Unexpected phase ${state.phase}`);
    expect(state.position.key).toBe(Position.fromData(mistake.position).key);
    expect(state.firstTry).toBeNull();
    expect(state.game.turns).toEqual(finished.turns.slice(0, mistake.turnIndex));
    expect(state.game.lastTurn?.side).toBe('black');
  });

  it('gives a clue and a second try', async () => {
    const session = await replay();
    await step(session, 'worst');
    const state = session.state.get();
    expect(state.phase === 'my-turn' && state.firstTry?.loss).toBe(mistake.loss);
    await step(session, 'best');
    expect(session.state.get()).toMatchObject({ phase: 'feedback', attempt: 'second', graded: { loss: 0 } });
  });

  it.each(['best', 'worst'] as const)('goes on to the end with the %s plays, and saves nothing', async (how) => {
    const before = await storage.readAll();
    const unfinished = real.state.get();
    const session = await replay();
    while (!isOver(session)) await step(session, how);
    const state = session.state.get();
    expect('game' in state && state.game.result).toBeTruthy();
    expect(await storage.readAll()).toEqual(before);
    expect(real.state.get()).toBe(unfinished);

    // After a reload, the real game is still on its second try.
    const { game } = createSessions(9);
    await game.resume();
    const resumed = game.state.get();
    expect(resumed.phase === 'my-turn' && resumed.firstTry).toBeTruthy();
  });

  it('keeps apart two games that ask the engine at the same time', async () => {
    const session = await replay();
    const replayed = new Set<string>();
    session.state.subscribe(() => {
      const state = session.state.get();
      if ('game' in state) replayed.add(state.game.id);
    });
    for (let turn = 0; turn < 20 && !isOver(session) && !isOver(real); turn++) {
      await Promise.all([step(real, 'worst'), step(session, 'worst')]);
    }
    expect(replayed.size).toBe(1);
    const realState = real.state.get();
    if (!('game' in realState)) throw new Error('No game');
    expect(replayed).not.toContain(realState.game.id);
    expect((await storage.listDecisions()).every(({ gameId }) => !replayed.has(gameId))).toBe(true);
  });

  it('goes on after the engine fails, also during a second try', async () => {
    const session = await replay();
    await step(session, 'worst');
    const state = session.state.get();
    if (state.phase !== 'my-turn') throw new Error('No second try');
    const [play] = state.position.legalPlays();
    if (!play) throw new Error('No play');
    await session.retry();
    expect(session.state.get()).toBe(state);
    // The ranking was kept from the first try, so the failure comes with the computer's turn.
    await session.keepFirstTry();
    engine.failNext = true;
    await session.continue();
    expect(session.state.get().phase).toBe('failed');
    await session.retry();
    expect(['my-turn', 'cannot-move']).toContain(session.state.get().phase);
  });

  it('remembers which mistake it is about until I stop or leave it finished', async () => {
    const session = await replay();
    playOn.leave();
    expect(playOn.current.get()).toMatchObject({ gameId: finished.id, index: 1 });
    while (!isOver(session)) await step(session, 'best');
    playOn.leave();
    expect(playOn.current.get()).toBeNull();
  });
});
