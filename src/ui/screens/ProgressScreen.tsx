import { type ProgressReport, reportProgress } from '../../application/progress-report';
import { config } from '../../config';
import { count, formatPoints, THEME_TEXT } from '../format';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';
import { AboutApp } from './AboutApp';
import { AppNotices } from './AppNotices';
import { DataControls } from './DataControls';
import { Settings } from './Settings';

export function ProgressScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => reportProgress(await storage.listDecisions()));
  return (
    <section aria-label="Progress">
      <AppNotices />
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your progress could not be loaded" tone="bad" />}
      {loaded.status === 'loaded' && <Report report={loaded.value} />}
      <Settings />
      <DataControls />
      <AboutApp />
    </section>
  );
}

function Report({ report: { overall, themes, costliest } }: { report: ProgressReport }) {
  if (overall.averageLoss === null) {
    return <Headline title="Nothing to show yet" note="Play a few moves to see how much they cost you." />;
  }
  return (
    <>
      <Headline
        title={`You lose ${formatPoints(overall.averageLoss)} points per move`}
        note={`Lower is better. Based on ${count(overall.decisions, 'move')} in games where you had a choice.`}
      />
      <p className="focus">
        {costliest ? (
          <>
            Work on <strong>{THEME_TEXT[costliest].name}</strong>. Of the types you’ve met at least
            {` ${config.progress.minDecisionsToHighlight} times`}, it costs you the most.
          </>
        ) : (
          `After ${config.progress.minDecisionsToHighlight} moves of one type, you’ll see what to work on.`
        )}
      </p>
      <table className="themes">
        <thead>
          <tr>
            <th scope="col">Type of position</th>
            <th scope="col">Points lost per move</th>
          </tr>
        </thead>
        <tbody>
          {themes.map(({ theme, averageLoss, decisions }) => (
            <tr key={theme} className={theme === costliest ? 'is-highlighted' : undefined}>
              <th scope="row">
                {THEME_TEXT[theme].name}
                <small>{THEME_TEXT[theme].meaning}</small>
              </th>
              <td>
                {averageLoss !== null && formatPoints(averageLoss)}
                <small>{count(decisions, 'move')}</small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
