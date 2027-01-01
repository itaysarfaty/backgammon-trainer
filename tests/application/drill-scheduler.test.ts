import { describe, expect, it } from 'vitest';
import { DrillScheduler } from '../../src/application/drill-scheduler';
import type { DrillCard } from '../../src/application/records';
import { Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Position } from '../../src/domain/position';
import { type Theme, ThemeClassifier } from '../../src/domain/theme';
import { SeededRandom } from '../support/seeded-random';

const TODAY = 20_000;
const scheduler = new DrillScheduler(new ThemeClassifier(), new SeededRandom(1));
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

  it('schedules an opening only once it has been missed', () => {
    const card = scheduler.newCard(opening, 'opening');
    expect(scheduler.review(card, 0, TODAY)).toMatchObject({ schedule: null, lastSeenDay: TODAY });
    expect(scheduler.review(card, 0.2, TODAY).schedule).toEqual({ stage: 0, dueDay: TODAY + 1 });
  });
});

describe('the daily pick', () => {
  it('fills up with ten different opening rolls at first', () => {
    const picked = scheduler.pickDaily([], TODAY);
    expect(new Set(picked.map(({ id }) => id)).size).toBe(10);
    expect(picked.every(({ source, theme }) => source === 'opening' && theme === 'opening')).toBe(true);
  });

  it('puts due mistakes first, mixes their themes, and leaves out later ones', () => {
    const cards = [
      dueCard('race 1', 'race', TODAY - 3),
      dueCard('race 2', 'race', TODAY - 2),
      dueCard('prime 1', 'priming', TODAY),
      dueCard('later', 'holding', TODAY + 1),
    ];
    const ids = scheduler.pickDaily(cards, TODAY).map(({ id }) => id);
    expect(ids.slice(0, 3)).toEqual(['race 1', 'prime 1', 'race 2']);
    expect(ids).toHaveLength(10);
    expect(ids).not.toContain('later');
  });

  it('asks those that get a new board last', () => {
    const fixed = (id: string) => ({ ...dueCard(id, 'race', TODAY - 5), schedule: { stage: 1, dueDay: TODAY - 5 } });
    const picked = scheduler.pickDaily([fixed('a'), dueCard('new', 'race', TODAY), fixed('b')], TODAY);
    expect(picked).toHaveLength(10);
    expect(picked[0]?.id).toBe('new');
    expect(picked.slice(-2).map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('prefers the openings not seen for longest', () => {
    const seen = scheduler.pickDaily([], TODAY).map((card) => scheduler.review(card, 0, TODAY));
    const next = scheduler.pickDaily(seen, TODAY + 1);
    const seenIds = new Set(seen.map(({ id }) => id));
    expect(next.slice(0, 5).every(({ id }) => !seenIds.has(id))).toBe(true);
    expect(next).toHaveLength(10);
  });

  it('still offers ten positions when most openings are scheduled for later', () => {
    const missed = scheduler.pickDaily([], TODAY).map((card) => scheduler.review(card, 0.5, TODAY));
    expect(scheduler.pickDaily(missed, TODAY)).toHaveLength(10);
  });
});
