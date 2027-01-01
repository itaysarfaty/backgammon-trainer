import { type Habit, reportHabits } from './habits';
import { reportProgress, type ThemeProgress } from './progress-report';
import type { Decision } from './records';

export interface Advice {
  /** What to work on, or null while nothing stands out. */
  readonly next: { readonly habit: Habit } | { readonly theme: ThemeProgress } | null;
  /** What is going better than before. */
  readonly improving: Habit | null;
}

/** The one piece of advice that the app gives, wherever it gives it. */
export function adviseOn(decisions: readonly Decision[]): Advice {
  const { focus, improving } = reportHabits(decisions);
  const { costliest } = reportProgress(decisions);
  // A habit says more about what to do than a kind of position, so it comes first.
  if (focus && focus !== improving) return { next: { habit: focus }, improving };
  return { next: costliest && { theme: costliest }, improving };
}
