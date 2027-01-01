import { expect, it } from 'vitest';
import type { Decision } from '../../src/application/records';
import { rateSkills, type Skill } from '../../src/application/skills';
import { Board } from '../../src/domain/board';
import type { Theme } from '../../src/domain/theme';

const position = { board: Board.initial().toData(), side: 'white', dice: [3, 1] };
const moves = (theme: Theme, mistakes: number, all: number) =>
  Array.from({ length: all }, (_, index) => ({ theme, lesson: null, position, decidedAt: index, loss: index < mistakes ? 0.1 : 0 }) as unknown as Decision);
const levelOf = (decisions: readonly Decision[], wanted: Skill) => rateSkills(decisions).find(({ skill }) => skill === wanted)?.level;

it('rates a skill by its share of good moves', () => {
  expect(levelOf(moves('opening', 2, 10), 'starting')).toBe('strong');
  expect(levelOf(moves('opening', 4, 10), 'starting')).toBe('getting there');
  expect(levelOf(moves('race', 5, 10), 'finishing')).toBe('needs work');
});

it('does not rate a skill that I needed only a few times', () => {
  expect(levelOf(moves('opening', 4, 4), 'starting')).toBeNull();
});

it('forgets old mistakes', () => {
  expect(levelOf(moves('opening', 20, 50), 'starting')).toBe('strong');
});
