import type { Advice } from '../application/advice';
import { config } from '../config';
import { count, HABIT_TEXT, THEME_TEXT } from './format';

/** Names what to work on and explains it in place: what it is, what to do, and why it came up. */
export function AdviceNote({ advice: { next, improving } }: { advice: Advice }) {
  const topic = next && ('habit' in next ? HABIT_TEXT[next.habit] : THEME_TEXT[next.theme.theme]);
  return (
    <>
      {topic && (
        <section className="group advice" aria-label="Work on next">
          <h3>Work on next</h3>
          <strong>{topic.name}</strong>
          <p>{topic.meaning}</p>
          <p>
            <b>Try this:</b> {topic.tip}
          </p>
          <small>{explainChoice(next)}</small>
        </section>
      )}
      {improving && (
        <section className="group advice" aria-label="Getting better at">
          <h3>Getting better at</h3>
          <strong>{HABIT_TEXT[improving].name}</strong>
        </section>
      )}
    </>
  );
}

function explainChoice(next: NonNullable<Advice['next']>): string {
  if ('habit' in next) return `At least ${config.habits.minMisses} of your recent mistakes came from this.`;
  const { decisions, good } = next.theme;
  return `${count(decisions - good, 'mistake')} in ${count(decisions, 'move')} of this kind.`;
}
