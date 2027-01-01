import type { HabitReport } from '../application/habits';
import { HABIT_TEXT } from './format';

/** What I am getting better at and what to work on next, or nothing until my games show it. */
export function HabitNote({ report: { focus, improving } }: { report: HabitReport }) {
  const next = focus === improving ? null : focus;
  if (!improving && !next) return null;
  return (
    <p className="focus">
      {improving && (
        <>
          You’re getting better at <strong>{HABIT_TEXT[improving]}</strong>.{' '}
        </>
      )}
      {next && (
        <>
          Next: <strong>{HABIT_TEXT[next]}</strong>. That’s what costs you the most in your games.
        </>
      )}
    </p>
  );
}
