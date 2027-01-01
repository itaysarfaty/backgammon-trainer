import { type MoveSummary, type ProgressReport, reportProgress, type ThemeProgress } from '../../application/progress-report';
import { type HabitReport, reportHabits } from '../../application/habits';
import { config } from '../../config';
import type { Theme } from '../../domain/theme';
import { count, formatPoints, HABIT_TEXT, THEME_TEXT } from '../format';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';

export function ProgressScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => {
    const decisions = await storage.listDecisions();
    return { progress: reportProgress(decisions), habits: reportHabits(decisions) };
  });
  return (
    <section aria-label="Progress">
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your progress could not be loaded" tone="bad" />}
      {loaded.status === 'loaded' && <Report {...loaded.value} />}
    </section>
  );
}

/** Three steps, each answering one question: how am I doing, what should I work on, and where does it go wrong? */
function Report({ progress, habits }: { progress: ProgressReport; habits: HabitReport }) {
  const { overall, themes } = progress;
  if (overall.averageLoss === null) {
    return <Headline title="Nothing to show yet" note="Play a few moves to see how many of them are good." />;
  }
  // One or two moves say little, so such situations come last.
  const isTelling = ({ decisions }: MoveSummary) => decisions >= config.progress.minDecisionsToHighlight;
  const inOrder = [...themes.filter(isTelling), ...themes.filter((each) => !isTelling(each))];
  return (
    <>
      <Headline
        title={`${shareOfGood(overall)} good moves`}
        note={`Out of ${count(overall.decisions, 'move')} where you had a choice. A good move is the best one or close to it.`}
      />
      <Advice habits={habits} costliest={progress.costliest} />
      <section className="group" aria-labelledby="themes">
        <h3 id="themes">Good moves by situation</h3>
        {inOrder.map((progressOfTheme) => (
          <ThemeRow key={progressOfTheme.theme} {...progressOfTheme} />
        ))}
      </section>
      <Numbers overall={overall.averageLoss} themes={themes} />
    </>
  );
}

/** What to work on next, and what is going better. */
function Advice({ habits: { focus, improving }, costliest }: { habits: HabitReport; costliest: Theme | null }) {
  // A habit says more about what to do than a kind of position, so it comes first.
  const nextHabit = focus === improving ? null : focus;
  const next = nextHabit ? HABIT_TEXT[nextHabit] : !improving && costliest && THEME_TEXT[costliest].name;
  return (
    <>
      {next && (
        <section className="group advice" aria-labelledby="next">
          <h3 id="next">Work on next</h3>
          <p>{next}</p>
          <small>This costs you the most in your games.</small>
        </section>
      )}
      {improving && (
        <section className="group advice" aria-labelledby="improving">
          <h3 id="improving">Getting better at</h3>
          <p>{HABIT_TEXT[improving]}</p>
        </section>
      )}
      {!next && !improving && (
        <section className="group advice" aria-labelledby="next">
          <h3 id="next">Work on next</h3>
          <small>After {config.progress.minDecisionsToHighlight} moves in one situation, you’ll see what to work on.</small>
        </section>
      )}
    </>
  );
}

/** One kind of position. What it means, and how many moves were counted, show after a tap. */
function ThemeRow({ theme, ...summary }: ThemeProgress) {
  const { name, meaning } = THEME_TEXT[theme];
  const share = shareOfGood(summary);
  return (
    <details name="theme" className="theme">
      <summary>
        <span>{name}</span>
        <span className="bar" aria-hidden="true">
          <span style={{ width: share }} />
        </span>
        <span>{share}</span>
      </summary>
      <p className="soft">
        {meaning}. {summary.good} of {count(summary.decisions, 'move')} {summary.good === 1 || summary.decisions === 1 ? 'was' : 'were'} good.
      </p>
    </details>
  );
}

function Numbers({ overall, themes }: { overall: number; themes: readonly ThemeProgress[] }) {
  const rows = [
    { name: 'All moves', averageLoss: overall },
    ...themes.map(({ theme, averageLoss }) => ({ name: THEME_TEXT[theme].name, averageLoss })),
  ];
  return (
    <details>
      <summary>See the numbers</summary>
      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">Points lost per move</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, averageLoss }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{averageLoss !== null && formatPoints(averageLoss)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="soft">A game is worth 1 point, or more when it counts double or triple. Lower is better.</p>
    </details>
  );
}

function shareOfGood({ good, decisions }: MoveSummary): string {
  return `${Math.round((good / decisions) * 100)}%`;
}
