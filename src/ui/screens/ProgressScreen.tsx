import { type ProgressReport, reportProgress } from '../../application/progress-report';
import { count, formatLoss } from '../format';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';
import { AboutApp } from './AboutApp';
import { DataControls } from './DataControls';

export function ProgressScreen() {
  const { mistakes } = useServices();
  const loaded = useLoaded(async () => reportProgress(await mistakes.listDecisions()));
  return (
    <section aria-label="Progress">
      <h2>Progress</h2>
      {loaded.status === 'loading' && <p role="status">Loading…</p>}
      {loaded.status === 'failed' && <p role="alert">Your progress could not be loaded.</p>}
      {loaded.status === 'loaded' && <Report report={loaded.value} />}
      <DataControls />
      <AboutApp />
    </section>
  );
}

function Report({ report }: { report: ProgressReport }) {
  const { overall, themes, costliest } = report;
  if (overall.averageLoss === null) return <p>Play a game to see how much your decisions cost you.</p>;
  return (
    <>
      <p>
        You lose <strong>{formatLoss(overall.averageLoss)}</strong> points per decision, over{' '}
        {count(overall.decisions, 'decision')} in games. Lower is better, and forced moves don&apos;t count.
      </p>
      {costliest ? (
        <p className="notice">
          Your costliest theme is <strong>{costliest}</strong>.
        </p>
      ) : (
        <p>There are too few decisions to name your costliest theme.</p>
      )}
      <table>
        <caption>Average points lost per decision</caption>
        <thead>
          <tr>
            <th scope="col">Theme</th>
            <th scope="col">Lost</th>
            <th scope="col">Decisions</th>
          </tr>
        </thead>
        <tbody>
          {themes.map(({ theme, averageLoss, decisions }) => (
            <tr key={theme} className={theme === costliest ? 'is-highlighted' : undefined}>
              <th scope="row">{theme}</th>
              <td>{averageLoss !== null && formatLoss(averageLoss)}</td>
              <td>{decisions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
