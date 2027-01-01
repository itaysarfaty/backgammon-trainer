import { type MoveSummary, type ProgressReport, reportProgress, type ThemeProgress } from '../../application/progress-report';
import { type Advice, adviseOn } from '../../application/advice';
import { config } from '../../config';
import { count, formatPoints, THEME_TEXT } from '../format';
import { AdviceNote } from '../AdviceNote';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';

export function ProgressScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => {
    const decisions = await storage.listDecisions();
    return { progress: reportProgress(decisions), advice: adviseOn(decisions) };
  });
  return (
    <section aria-label="Progress">
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your progress could not be loaded" tone="bad" />}
      {loaded.status === 'loaded' && <Report {...loaded.value} />}
    </section>
  );
}

/** A few small groups, each answering one question: how am I doing, what should I work on, and where am I weak or strong? */
function Report({ progress, advice }: { progress: ProgressReport; advice: Advice }) {
  const { overall, themes } = progress;
  if (overall.averageLoss === null) {
    return <Headline title="Nothing to show yet" note="Play a few moves to see how many of them are good." />;
  }
  // One or two moves say little, so such situations are kept apart.
  const isTelling = ({ decisions }: MoveSummary) => decisions >= config.progress.minDecisionsToHighlight;
  const telling = themes.filter(isTelling);
  const isWeak = (theme: MoveSummary) => theme.good / theme.decisions < overall.good / overall.decisions;
  const unclear = themes.filter((theme) => !isTelling(theme));
  return (
    <>
      <Headline
        title={`${shareOfGood(overall)} good moves`}
        note={`${overall.good} of ${count(overall.decisions, 'move')} were the best or close to it.`}
      />
      <AdviceNote advice={advice} />
      {!advice.next && (
        <section className="group advice" aria-label="Work on next">
          <h3>Work on next</h3>
          <strong>Nothing stands out yet</strong>
          <p className="soft">After a few mistakes of the same kind, you’ll see here what to do about them.</p>
        </section>
      )}
      <ThemeGroup title="Weaker than your usual" themes={telling.filter(isWeak)} />
      <ThemeGroup title="Your usual or better" themes={telling.filter((theme) => !isWeak(theme)).reverse()} />
      {unclear.length > 0 && (
        <details>
          <summary>Too few moves to tell ({unclear.length})</summary>
          <div className="themes">
            {unclear.map((theme) => (
              <ThemeRow key={theme.theme} {...theme} />
            ))}
          </div>
        </details>
      )}
      <Numbers overall={overall.averageLoss} themes={themes} />
    </>
  );
}

function ThemeGroup({ title, themes }: { title: string; themes: readonly ThemeProgress[] }) {
  if (themes.length === 0) return null;
  return (
    <section className="group themes" aria-label={title}>
      <h3>{title}</h3>
      {themes.map((theme) => (
        <ThemeRow key={theme.theme} {...theme} />
      ))}
    </section>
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
        <span>{share}</span>
      </summary>
      <p className="soft">
        {meaning} {summary.good} of {count(summary.decisions, 'move')} {summary.good === 1 || summary.decisions === 1 ? 'was' : 'were'} good.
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
      <p className="soft">A game is worth 1 point, or more when it counts double or triple. Lower is better. Moves without a choice don’t count.</p>
    </details>
  );
}

function shareOfGood({ good, decisions }: MoveSummary): string {
  return `${Math.round((good / decisions) * 100)}%`;
}
