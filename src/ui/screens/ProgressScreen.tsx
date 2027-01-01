import { type MoveSummary, type ProgressReport, reportProgress } from '../../application/progress-report';
import { type HabitReport, reportHabits } from '../../application/habits';
import { config } from '../../config';
import { count, formatPoints, THEME_TEXT } from '../format';
import { HabitNote } from '../HabitNote';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';
import { AboutApp } from './AboutApp';
import { AppVersion, UpdateNotice } from './AppNotices';
import { DataControls } from './DataControls';
import { Settings } from './Settings';

export function ProgressScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => {
    const decisions = await storage.listDecisions();
    return { progress: reportProgress(decisions), habits: reportHabits(decisions) };
  });
  return (
    <section aria-label="Progress">
      <UpdateNotice />
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your progress could not be loaded" tone="bad" />}
      {loaded.status === 'loaded' && <Report {...loaded.value} />}
      <Settings />
      <DataControls />
      <AboutApp />
      <AppVersion />
    </section>
  );
}

function Report({ progress, habits }: { progress: ProgressReport; habits: HabitReport }) {
  const { overall, themes } = progress;
  // A habit says more about what to do than a kind of position, so it comes first.
  const hasHabit = habits.focus !== null || habits.improving !== null;
  const costliest = hasHabit ? null : progress.costliest;
  if (overall.averageLoss === null) {
    return <Headline title="Nothing to show yet" note="Play a few moves to see how many of them are good." />;
  }
  return (
    <>
      <Headline
        title={`${shareOfGood(overall)} good moves`}
        note={`A good move is the best one or close to it. Counted over ${count(overall.decisions, 'move')} where you had a choice.`}
      />
      {hasHabit ? (
        <HabitNote report={habits} />
      ) : (
        <p className="focus">
          {costliest ? (
            <>
              Work on <strong>{THEME_TEXT[costliest].name.toLowerCase()}</strong>. That’s where your mistakes cost you the
              most.
            </>
          ) : (
            `After ${config.progress.minDecisionsToHighlight} moves of one kind, you’ll see what to work on.`
          )}
        </p>
      )}
      <table className="themes">
        <thead>
          <tr>
            <th scope="col">What you were doing</th>
            <th scope="col">Good moves</th>
          </tr>
        </thead>
        <tbody>
          {themes.map(({ theme, ...summary }) => (
            <tr key={theme} className={theme === costliest ? 'is-highlighted' : undefined}>
              <th scope="row">
                {THEME_TEXT[theme].name}
                <small>{THEME_TEXT[theme].meaning}</small>
              </th>
              <td>
                {shareOfGood(summary)}
                <small>
                  {summary.good} of {summary.decisions}
                </small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
            {[{ name: 'All moves', averageLoss: overall.averageLoss }, ...themes.map(({ theme, averageLoss }) => ({ name: THEME_TEXT[theme].name, averageLoss }))].map(
              ({ name, averageLoss }) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{averageLoss !== null && formatPoints(averageLoss)}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
        <p className="soft">A game is worth 1 point, or more when it counts double or triple. Lower is better.</p>
      </details>
    </>
  );
}

function shareOfGood({ good, decisions }: MoveSummary): string {
  return `${Math.round((good / decisions) * 100)}%`;
}
