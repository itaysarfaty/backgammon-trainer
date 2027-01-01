import type { Advice } from '../application/advice';
import { config } from '../config';
import { count, HABIT_TEXT, situationText } from './format';

/** Names what to work on and explains it in place, one short line each: why it came up, what it is, and what to do. */
export function AdviceNote({ advice: { next, improving } }: { advice: Advice }) {
  const topic = next && ('habit' in next ? HABIT_TEXT[next.habit] : situationText(next.situation));
  return (
    <>
      {topic && (
        <section className="group advice" aria-label="Work on next">
          <h3>
            Work on next <span>{explainChoice(next)}</span>
          </h3>
          <strong>{topic.name}</strong>
          <p className="soft">{topic.meaning}</p>
          <h3>Try this</h3>
          <p>{topic.tip}</p>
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
  if ('habit' in next) return `${config.habits.minMisses}+ recent mistakes`;
  const { decisions, good } = next.situation;
  return `${count(decisions - good, 'mistake')} in ${count(decisions, 'move')}`;
}
