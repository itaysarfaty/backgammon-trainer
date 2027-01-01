import { config } from '../config';
import type { Lesson } from '../domain/lesson';
import { learnedLesson } from './lesson-finder';
import { isMistake } from './mistake-analyzer';
import type { Decision } from './records';

/** Choices that come up again and again. A lesson and its opposite belong to the same one. */
export type Habit = 'hitting' | 'safety' | 'pairs' | 'leaving' | 'finishing';

const HABIT_OF: Record<Lesson, Habit> = {
  hit: 'hitting',
  'hold fire': 'hitting',
  'stay safe': 'safety',
  'be bold': 'safety',
  'pair up': 'pairs',
  run: 'leaving',
  wait: 'leaving',
  'take off': 'finishing',
  'come home': 'finishing',
};

export function habitOf(lesson: Lesson): Habit {
  return HABIT_OF[lesson];
}

export interface HabitReport {
  /** The share of the equity lost to ignored lessons that each habit is to blame for, from 0 to 1. */
  readonly costShares: Readonly<Record<Habit, number>>;
}

/** Looks for habits in the latest graded plays from games whose positions teach a lesson. */
export function reportHabits(decisions: readonly Decision[]): HabitReport {
  const { window } = config.habits;
  const lessons = decisions
    .toSorted((a, b) => a.decidedAt - b.decidedAt)
    .flatMap((decision) => {
      const lesson = learnedLesson(decision);
      return lesson ? [{ habit: habitOf(lesson), loss: isMistake(decision.loss) ? decision.loss : 0 }] : [];
    })
    .slice(-window);
  const costOf = (wanted: Habit) => lessons.reduce((sum, { habit, loss }) => sum + (habit === wanted ? loss : 0), 0);
  const total = lessons.reduce((sum, { loss }) => sum + loss, 0);
  const shareOf = (habit: Habit) => (total > 0 ? costOf(habit) / total : 0);
  return {
    costShares: {
      hitting: shareOf('hitting'),
      safety: shareOf('safety'),
      pairs: shareOf('pairs'),
      leaving: shareOf('leaving'),
      finishing: shareOf('finishing'),
    },
  };
}
