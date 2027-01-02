import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { adviseOn, type Topic } from '../../src/application/advice';
import { DrillScheduler } from '../../src/application/drill-scheduler';
import type { DrillSession } from '../../src/application/drill-session';
import { MistakeAnalyzer } from '../../src/application/mistake-analyzer';
import { Practice } from '../../src/application/practice';
import type { DrillCard } from '../../src/application/records';
import type { Skill } from '../../src/application/skills';
import { loadStarterSet } from '../../src/application/starter-set';
import { VariationGenerator } from '../../src/application/variation-generator';
import { config } from '../../src/config';
import { type Lesson } from '../../src/domain/lesson';
import { Position } from '../../src/domain/position';
import { ThemeClassifier } from '../../src/domain/theme';
import { IndexedDbStorage } from '../../src/infrastructure/indexed-db-storage';
import { FakeClock, FakeEngine } from '../support/fakes';
import { SeededRandom } from '../support/seeded-random';

let databases = 0;
let storage: IndexedDbStorage;
let engine: FakeEngine;
let clock: FakeClock;
let practice: Practice;
let scheduler: DrillScheduler;

const lessonOf = new Map(loadStarterSet().map(({ lesson, position }) => [position.key, lesson]));

function createPractice(seed = 1): Practice {
  const classifier = new ThemeClassifier();
  const random = new SeededRandom(seed);
  const analyzer = new MistakeAnalyzer(engine, classifier);
  scheduler = new DrillScheduler(classifier, random, loadStarterSet());
  const variations = new VariationGenerator(engine, classifier, random);
  return new Practice({ analyzer, scheduler, variations, storage, clock, random });
}

beforeEach(async () => {
  storage = await IndexedDbStorage.open(`practice-${databases++}`);
  engine = new FakeEngine();
  clock = new FakeClock();
  practice = createPractice();
});

async function begin(topic: Topic): Promise<DrillSession> {
  practice.start(topic);
  const session = practice.round.get()?.session;
  if (!session) throw new Error('No round');
  await session.open();
  return session;
}

function questionOf(session: DrillSession) {
  const state = session.state.get();
  if (state.phase !== 'question') throw new Error(`Unexpected phase ${state.phase}`);
  return state;
}

async function idsOf(topic: Topic): Promise<string[]> {
  return questionOf(await begin(topic)).drill.items.map(({ card }) => card.id);
}

/** Answers with the best or the worst play. */
async function answer(session: DrillSession, how: 'right' | 'wrong'): Promise<void> {
  const plays = await engine.rankPlays(questionOf(session).position);
  const play = plays.at(how === 'right' ? 0 : -1)?.play;
  if (!play) throw new Error('No play');
  await session.answer(play);
}

describe('a round', () => {
  const MIXES: [Skill, Lesson[], Lesson[]][] = [
    ['capturing', ['hit'], ['hold fire']],
    ['leaving', ['run'], ['wait']],
    ['pairs', ['pair up'], ['hit', 'run']],
    ['finishing', ['take off', 'come home'], ['stay safe']],
  ];

  it.each(MIXES)('about %s mixes boards that call for it with others', async (skill, calls, others) => {
    const counts = new Set<number>();
    const firsts = new Set<boolean>();
    for (let round = 0; round < 12; round++) {
      const ids = await idsOf({ skill });
      expect(new Set(ids).size).toBe(5);
      const lessons = ids.map((id) => lessonOf.get(id) as Lesson);
      expect(lessons.every((lesson) => [...calls, ...others].includes(lesson))).toBe(true);
      counts.add(lessons.filter((lesson) => calls.includes(lesson)).length);
      firsts.add(calls.includes(lessons[0] as Lesson));
    }
    // Neither the number nor the order tells me which ones they are.
    expect([...counts].sort()).toEqual([2, 3]);
    expect(firsts.size).toBe(2);
  });

  it('about starting a game asks opening rolls, each once before any comes back', async () => {
    const ids = [...(await idsOf({ skill: 'starting' })), ...(await idsOf({ skill: 'starting' })), ...(await idsOf({ skill: 'starting' }))];
    expect(new Set(ids).size).toBe(15);
    expect(await idsOf({ skill: 'starting' })).toHaveLength(5);
  });

  it('about a kind of position asks only such positions', async () => {
    const session = await begin({ situation: { theme: 'priming', isLeading: false } });
    for (const { card } of questionOf(session).drill.items) expect(card.theme).toBe('priming');
  });

  it('repeats no board while there are others', async () => {
    const ids: string[] = [];
    for (let round = 0; round < 13; round++) ids.push(...(await idsOf({ skill: 'capturing' })));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives a clue and a second try, and asks each board only once', async () => {
    const session = await begin({ skill: 'capturing' });
    await answer(session, 'wrong');
    expect(questionOf(session)).toMatchObject({ attempt: 'second', index: 0 });
    expect(questionOf(session).hint).toBeTruthy();
    await answer(session, 'right');
    expect(session.state.get()).toMatchObject({ phase: 'answer', attempt: 'second' });
    session.next();
    for (let index = 1; index < 5; index++) {
      expect(questionOf(session)).toMatchObject({ attempt: 'first', index });
      await answer(session, 'right');
      session.next();
    }
    expect(session.state.get().phase).toBe('done');
  });
});

describe('what a round saves', () => {
  it('is nothing but the cards, at once, and the missed ones come back the next day', async () => {
    const before = await storage.readAll();
    const session = await begin({ skill: 'leaving' });
    expect(await storage.readAll()).toEqual(before);

    const missed = questionOf(session).drill.items[0]?.card.id ?? '';
    await answer(session, 'wrong');
    // The round is forgotten here, as when the app closes during the second try.
    practice = createPractice(2);
    const { cards, ...rest } = await storage.readAll();
    expect(rest).toEqual({ activeGame: null, finishedGames: [], decisions: [], dailyDrill: null });
    expect(cards).toMatchObject([{ id: missed, schedule: { stage: 0, dueDay: clock.day + 1 } }]);

    clock.day++;
    const daily = scheduler.pickDaily(await storage.listCards(), clock.day, { costShares: { hitting: 0, safety: 0, pairs: 0, leaving: 0, finishing: 0 } });
    expect(daily[0]?.id).toBe(missed);
  });

  it('leaves the daily drill as it is, and asks none of its boards', async () => {
    const openings = scheduler.builtIn([]).filter(({ card }) => card.theme === 'opening');
    const items = openings.slice(0, 5).map(({ card }) => ({ card, loss: null }));
    const drill = { day: clock.day, items };
    await storage.saveDailyDrill(drill);
    const inDrill = items.map(({ card }) => card.id);
    for (let round = 0; round < 3; round++) {
      const session = await begin({ skill: 'starting' });
      for (const { card } of questionOf(session).drill.items) expect(inDrill).not.toContain(card.id);
      await answer(session, 'wrong');
    }
    expect(await storage.loadDailyDrill()).toEqual(drill);
  });

  it('never takes a board whose day has come, because a daily drill is yet to ask it', async () => {
    const due = dueCards(6, clock.day);
    await storage.replaceAll({ ...(await storage.readAll()), cards: due });
    expect(await practice.canStart({ skill: 'starting' })).toBe(true);
    for (let round = 0; round < 3; round++) {
      for (const id of await idsOf({ skill: 'starting' })) expect(due.map((card) => card.id)).not.toContain(id);
    }
  });

  it('keeps the schedule of a board that I get right before its day, and restarts it when I miss it', async () => {
    const scheduled = dueCards(15, clock.day + 5).map((card) => ({ ...card, schedule: { stage: 2, dueDay: clock.day + 5 } }));
    await storage.replaceAll({ ...(await storage.readAll()), cards: scheduled });
    const session = await begin({ skill: 'starting' });
    const [right, wrong] = questionOf(session).drill.items.map(({ card }) => card.id);
    await answer(session, 'right');
    session.next();
    await answer(session, 'wrong');
    const saved = new Map((await storage.listCards()).map((card) => [card.id, card.schedule]));
    expect(saved.get(right ?? '')).toEqual({ stage: 2, dueDay: clock.day + 5 });
    expect(saved.get(wrong ?? '')).toEqual({ stage: 0, dueDay: clock.day + 1 });
  });

  function dueCards(count: number, dueDay: number): DrillCard[] {
    return scheduler
      .builtIn([])
      .filter(({ card }) => card.theme === 'opening')
      .slice(0, count)
      .map(({ card }) => ({ ...card, schedule: { stage: 0, dueDay } }));
  }
});

describe('practice', () => {
  it('is offered for every skill, but not for a kind of position with few boards', async () => {
    for (const skill of ['starting', 'pairs', 'capturing', 'leaving', 'finishing'] as const) {
      expect(await practice.canStart({ skill })).toBe(true);
    }
    expect(await practice.canStart({ situation: { theme: 'blitz', isLeading: true } })).toBe(true);
    expect(await practice.canStart({ situation: { theme: 'holding', isLeading: false } })).toBe(false);
    expect(await practice.canStart({ situation: { theme: 'back game', isLeading: false } })).toBe(false);
  });

  it('keeps the round while I look at another screen, until it is over', async () => {
    const session = await begin({ skill: 'pairs' });
    practice.leave();
    expect(practice.round.get()?.session).toBe(session);
    for (let index = 0; index < 5; index++) {
      await answer(session, 'right');
      session.next();
    }
    practice.leave();
    expect(practice.round.get()).toBeNull();
  });

  it('goes on past midnight', async () => {
    const session = await begin({ skill: 'pairs' });
    await answer(session, 'wrong');
    clock.day++;
    await session.open();
    expect(questionOf(session).attempt).toBe('second');
  });

  it('leaves advice and skill ratings alone', async () => {
    const before = adviseOn(await storage.listDecisions());
    const session = await begin({ skill: 'pairs' });
    await answer(session, 'wrong');
    expect(adviseOn(await storage.listDecisions())).toEqual(before);
  });
});

it('counts only misses outside the daily drill', () => {
  const [board] = scheduler.builtIn([]);
  if (!board) throw new Error('No board');
  const { card } = board;
  expect(Position.fromData(card.position).key).toBe(card.id);
  expect(scheduler.reviewPractice(card, 0, 7)).toEqual({ ...card, lastSeenDay: 7 });
  expect(scheduler.reviewPractice(card, config.feedback.mistakeLoss, 7)).toEqual(scheduler.review(card, config.feedback.mistakeLoss, 7));
});
