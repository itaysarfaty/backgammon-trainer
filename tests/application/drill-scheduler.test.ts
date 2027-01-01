import { describe, expect, it } from 'vitest';
import { DrillScheduler } from '../../src/application/drill-scheduler';
import { reportHabits } from '../../src/application/habits';
import type { DrillCard } from '../../src/application/records';
import { loadStarterSet } from '../../src/application/starter-set';
import { config } from '../../src/config';
import { Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Position } from '../../src/domain/position';
import { type Theme, ThemeClassifier } from '../../src/domain/theme';
import { SeededRandom } from '../support/seeded-random';

const TODAY = 20_000;
const NO_HABITS = reportHabits([]);
const scheduler = new DrillScheduler(new ThemeClassifier(), new SeededRandom(1), loadStarterSet());
const opening = new Position(Board.initial(), 'white', new Dice(3, 1));

function dueCard(id: string, theme: Theme, dueDay: number): DrillCard {
  return { ...scheduler.newCard(opening, 'mistake'), id, theme, schedule: { stage: 0, dueDay } };
}

describe('repetition', () => {
  it('comes back after 1, 3, 7, 14 and then every 30 days', () => {
    let card = dueCard('a', 'race', TODAY);
    let today = TODAY;
    const gaps: number[] = [];
    card = scheduler.review(card, 0.2, today);
    for (let answer = 0; answer < 6; answer++) {
      const dueDay = card.schedule?.dueDay ?? 0;
      gaps.push(dueDay - today);
      today = dueDay;
      card = scheduler.review(card, 0, today);
    }
    expect(gaps).toEqual([1, 3, 7, 14, 30, 30]);
  });

  it('starts over after a wrong answer', () => {
    const card = { ...dueCard('a', 'race', TODAY), schedule: { stage: 3, dueDay: TODAY } };
    expect(scheduler.review(card, 0.05, TODAY).schedule).toEqual({ stage: 0, dueDay: TODAY + 1 });
    expect(scheduler.review(card, 0.049, TODAY).schedule).toEqual({ stage: 4, dueDay: TODAY + 30 });
  });

  it('adds up what the misses cost', () => {
    const once = scheduler.review(scheduler.newCard(opening, 'starter'), 0.2, TODAY);
    const right = scheduler.review(once, 0, TODAY + 1);
    expect(right.cost).toBe(0.2);
    expect(scheduler.review(right, 0.1, TODAY + 4).cost).toBeCloseTo(0.3);
  });

  it('schedules an opening only once it has been missed', () => {
    const card = scheduler.newCard(opening, 'opening');
    expect(scheduler.review(card, 0, TODAY)).toMatchObject({ schedule: null, lastSeenDay: TODAY });
    expect(scheduler.review(card, 0.2, TODAY).schedule).toEqual({ stage: 0, dueDay: TODAY + 1 });
  });
});

describe('the daily pick', () => {
  it('starts with a few opening rolls and then a starter for each of several lessons', () => {
    const picked = scheduler.pickDaily([], TODAY, NO_HABITS);
    expect(new Set(picked.map(({ id }) => id)).size).toBe(10);
    const openings = picked.filter(({ source }) => source === 'opening');
    const starters = picked.filter(({ source }) => source === 'starter');
    expect(openings).toHaveLength(config.drill.openingsPerDay);
    expect(starters).toHaveLength(10 - config.drill.openingsPerDay);
    expect(new Set(starters.map(({ lesson }) => lesson)).size).toBe(starters.length);
  });

  it('puts due mistakes first, mixes their themes, and leaves out later ones', () => {
    const cards = [
      dueCard('race 1', 'race', TODAY - 3),
      dueCard('race 2', 'race', TODAY - 2),
      dueCard('prime 1', 'priming', TODAY),
      dueCard('later', 'holding', TODAY + 1),
    ];
    const ids = scheduler.pickDaily(cards, TODAY, NO_HABITS).map(({ id }) => id);
    expect(ids.slice(0, 3)).toEqual(['race 1', 'prime 1', 'race 2']);
    expect(ids).toHaveLength(10);
    expect(ids).not.toContain('later');
  });

  it('takes the costliest when more are due than fit, whenever they were due', () => {
    const small = Array.from({ length: 12 }, (_, i) => ({ ...dueCard(`small ${i}`, 'race', TODAY - 9), cost: 0.05 }));
    const big = { ...dueCard('big', 'priming', TODAY), cost: 0.4 };
    const ids = scheduler.pickDaily([...small, big], TODAY, NO_HABITS).map(({ id }) => id);
    expect(ids).toHaveLength(10);
    expect(ids).toContain('big');
  });

  it('puts a costly habit before others of the same size, in mistakes and in new positions', () => {
    const habits = { ...NO_HABITS, costShares: { ...NO_HABITS.costShares, hitting: 0.7, leaving: 0.3 } };
    const others = Array.from({ length: 12 }, (_, i) => ({ ...dueCard(`other ${i}`, 'race', TODAY - 9), cost: 0.1 }));
    const hit: DrillCard = { ...dueCard('hit', 'race', TODAY), cost: 0.1, lesson: 'hit' };
    expect(scheduler.pickDaily([...others, hit], TODAY, habits).map(({ id }) => id)).toContain('hit');

    const starters = scheduler.pickDaily([], TODAY, habits).filter(({ source }) => source === 'starter');
    expect(starters.slice(0, 2).map(({ lesson }) => lesson).sort()).toEqual(['hit', 'hold fire']);
  });

  it('asks those that get a new board last', () => {
    const fixed = (id: string) => ({ ...dueCard(id, 'race', TODAY - 5), schedule: { stage: 1, dueDay: TODAY - 5 } });
    const picked = scheduler.pickDaily([fixed('a'), dueCard('new', 'race', TODAY), fixed('b')], TODAY, NO_HABITS);
    expect(picked).toHaveLength(10);
    expect(picked[0]?.id).toBe('new');
    expect(picked.slice(-2).map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('shows nothing twice until everything of its kind has been shown', () => {
    const seen = new Map<string, DrillCard>();
    const count = (source: string) => [...seen.values()].filter((card) => card.source === source).length;
    for (let day = TODAY; count('starter') < loadStarterSet().length; day++) {
      const isOpeningNew = count('opening') < 15;
      for (const card of scheduler.pickDaily([...seen.values()], day, NO_HABITS)) {
        if (card.source === 'opening' ? isOpeningNew : count('starter') < loadStarterSet().length) {
          expect(seen.has(card.id)).toBe(false);
        }
        seen.set(card.id, scheduler.review(card, 0, day));
      }
    }
    expect(count('opening')).toBe(15);
  });

  it('still offers ten positions when everything else is scheduled for later', () => {
    const few = new DrillScheduler(new ThemeClassifier(), new SeededRandom(1), loadStarterSet().slice(0, 9));
    const missed = few.pickDaily([], TODAY, NO_HABITS).map((card) => few.review(card, 0.5, TODAY));
    expect(few.pickDaily(missed, TODAY, NO_HABITS)).toHaveLength(10);
  });
});
