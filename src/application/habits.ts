import { config } from '../config';
import type { Lesson } from '../domain/lesson';
import { learnedLesson } from './lesson-finder';
import { isMistake } from './mistake-analyzer';
import type { Decision } from './records';

/** Choices that come up in every game. A lesson and its opposite belong to the same one. */
export const HABITS = ['hitting', 'safety', 'pairs', 'leaving', 'finishing'] as const;

export type Habit = (typeof HABITS)[number];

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
  /** The costliest habit, once it has shown more than once or twice. */
  readonly focus: Habit | null;
  /** The habit whose lessons I follow clearly more often than before. */
  readonly improving: Habit | null;
}

/** Looks for habits in the latest graded plays from games whose positions teach a lesson. */
export function reportHabits(decisions: readonly Decision[]): HabitReport {
  const { window, minMisses } = config.habits;
  const lessons = decisions
    .toSorted((a, b) => a.decidedAt - b.decidedAt)
    .flatMap((decision) => {
      const lesson = learnedLesson(decision);
      return lesson ? [{ habit: habitOf(lesson), loss: isMistake(decision.loss) ? decision.loss : 0 }] : [];
    })
    .slice(-window);
  const byHabit = HABITS.map((habit) => {
    const losses = lessons.filter((each) => each.habit === habit).map(({ loss }) => loss);
    return {
      habit,
      misses: losses.filter((loss) => loss > 0).length,
      cost: losses.reduce((sum, loss) => sum + loss, 0),
      gain: recentGain(losses),
    };
  });
  const total = byHabit.reduce((sum, { cost }) => sum + cost, 0);
  const [costliest] = byHabit.filter(({ misses }) => misses >= minMisses).sort((a, b) => b.cost - a.cost);
  const [improved] = byHabit.filter(({ gain }) => gain >= config.habits.minGain).sort((a, b) => b.gain - a.gain);
  const shareOf = (wanted: Habit) => (total > 0 ? (byHabit.find(({ habit }) => habit === wanted)?.cost ?? 0) / total : 0);
  return {
    costShares: {
      hitting: shareOf('hitting'),
      safety: shareOf('safety'),
      pairs: shareOf('pairs'),
      leaving: shareOf('leaving'),
      finishing: shareOf('finishing'),
    },
    focus: costliest?.habit ?? null,
    improving: improved?.habit ?? null,
  };
}

/** How much the share of good moves rose from the earlier half to the later one, or 0 if there are too few. */
function recentGain(losses: readonly number[]): number {
  const half = Math.floor(losses.length / 2);
  if (half < config.habits.minPerHalf) return 0;
  const shareOfGood = (part: readonly number[]) => part.filter((loss) => loss === 0).length / part.length;
  return shareOfGood(losses.slice(-half)) - shareOfGood(losses.slice(0, half));
}
