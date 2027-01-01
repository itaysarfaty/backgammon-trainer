import type { Advice } from '../application/advice';
import { config } from '../config';
import { count, HABIT_TEXT, situationText } from './format';

/** Names the one thing to practice and says what to do about it, one short line each. */
export function AdviceNote({ advice: { next, improving } }: { advice: Advice }) {
  const topic = next && ('habit' in next ? HABIT_TEXT[next.habit] : situationText(next.situation));
  return (
    <section className="advice" aria-label="Practice this next">
      <h3>Practice this next</h3>
      {topic ? (
        <>
          <strong>{topic.name}</strong>
          <p>{topic.tip}</p>
          <p className="soft">
            {topic.meaning} {explainChoice(next)}
          </p>
        </>
      ) : (
        <>
          <strong>Nothing stands out yet</strong>
          <p className="soft">After a few mistakes of the same kind, you’ll see here what to do about them.</p>
        </>
      )}
      {improving && <p className="improving">Getting better at: {HABIT_TEXT[improving].name}</p>}
    </section>
  );
}

function explainChoice(next: NonNullable<Advice['next']>): string {
  if ('habit' in next) return `You made at least ${config.habits.minMisses} such mistakes lately.`;
  const { decisions, good } = next.situation;
  return `You made ${count(decisions - good, 'mistake')} here in ${count(decisions, 'move')}.`;
}
