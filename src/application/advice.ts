import { type Habit, habitOf, reportHabits } from './habits';
import { learnedLesson } from './lesson-finder';
import { isMistake } from './mistake-analyzer';
import { isIn, reportProgress, type Situation } from './progress-report';
import type { Decision } from './records';

export type Topic = { readonly habit: Habit } | { readonly situation: Situation };

export interface Advice {
  /** What to work on, or null while nothing stands out. */
  readonly next: Topic | null;
  /** My latest mistake of that kind. */
  readonly example: Decision | null;
  /** What is going better than before. */
  readonly improving: Habit | null;
}

/** The one piece of advice that the app gives, wherever it gives it. */
export function adviseOn(decisions: readonly Decision[]): Advice {
  const { focus, improving } = reportHabits(decisions);
  const { costliest } = reportProgress(decisions);
  // A habit says more about what to do than a kind of position, so it comes first.
  const next: Topic | null = focus && focus !== improving ? { habit: focus } : costliest && { situation: costliest };
  const [example = null] = decisions
    .filter((decision) => next !== null && isMistake(decision.loss) && isAbout(decision, next))
    .toSorted((a, b) => b.decidedAt - a.decidedAt);
  return { next, example, improving };
}

function isAbout(decision: Decision, topic: Topic): boolean {
  if ('situation' in topic) return isIn(decision, topic.situation);
  const lesson = learnedLesson(decision);
  return lesson !== null && habitOf(lesson) === topic.habit;
}
