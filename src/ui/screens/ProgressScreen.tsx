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

/** One picture and one thing to practice. Everything else waits behind a tap. */
function Report({ progress, advice }: { progress: ProgressReport; advice: Advice }) {
  const { overall, themes } = progress;
  if (overall.averageLoss === null) {
    return <Headline title="Nothing to show yet" note="Play a few moves to see how many of them are good." />;
  }
  return (
    <>
      <Score {...overall} />
      <AdviceNote advice={advice} />
      <details className="more">
        <summary>Where you’re strong and weak</summary>
        <Situations overall={overall} themes={themes} />
      </details>
      <Numbers overall={overall} averageLoss={overall.averageLoss} themes={themes} />
    </>
  );
}

/** The share of good moves, as ten circles. */
function Score({ good, decisions }: MoveSummary) {
  const inTen = Math.round((good / decisions) * 10);
  const title = () => {
    if (good === decisions) return 'All your moves are good so far';
    if (inTen === 10) return 'Nearly all your moves are good';
    return inTen === 0 ? 'Few of your moves are good yet' : `About ${inTen} in 10 of your moves are good`;
  };
  return (
    <div className="score">
      <div aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <i key={index} className={index < inTen ? 'good' : undefined} />
        ))}
      </div>
      <h2>{title()}</h2>
    </div>
  );
}

function Situations({ overall, themes }: { overall: MoveSummary; themes: readonly ThemeProgress[] }) {
  // One or two moves say little, so such situations are kept apart.
  const isTelling = ({ decisions }: MoveSummary) => decisions >= config.progress.minDecisionsToHighlight;
  const telling = themes.filter(isTelling);
  const isWeak = (theme: MoveSummary) => theme.good / theme.decisions < overall.good / overall.decisions;
  return (
    <>
      <ThemeGroup title="Weaker than your usual" themes={telling.filter(isWeak)} />
      <ThemeGroup title="Your usual or better" themes={telling.filter((theme) => !isWeak(theme)).reverse()} />
      <ThemeGroup title="Too few moves to tell" themes={themes.filter((theme) => !isTelling(theme))} isTelling={false} />
    </>
  );
}

interface ThemeGroupProps {
  readonly title: string;
  readonly themes: readonly ThemeProgress[];
  /** Whether there are enough moves for a share to mean something. */
  readonly isTelling?: boolean;
}

function ThemeGroup({ title, themes, isTelling = true }: ThemeGroupProps) {
  if (themes.length === 0) return null;
  return (
    <section className="group themes" aria-label={title}>
      <h3>{title}</h3>
      {themes.map((theme) => (
        <ThemeRow key={theme.theme} {...theme} isTelling={isTelling} />
      ))}
    </section>
  );
}

/** One kind of position. What it means, and how many moves were counted, show after a tap. */
function ThemeRow({ theme, isTelling, ...summary }: ThemeProgress & { isTelling: boolean }) {
  const { name, meaning } = THEME_TEXT[theme];
  return (
    <details name="theme" className="theme">
      <summary>
        <span>{name}</span>
        {isTelling && <span>{shareOfGood(summary)}</span>}
      </summary>
      <p className="soft">
        {meaning} {summary.good} of {count(summary.decisions, 'move')} {summary.good === 1 || summary.decisions === 1 ? 'was' : 'were'} good.
      </p>
    </details>
  );
}

interface NumbersProps {
  readonly overall: MoveSummary;
  readonly averageLoss: number;
  readonly themes: readonly ThemeProgress[];
}

function Numbers({ overall, averageLoss: overallLoss, themes }: NumbersProps) {
  const rows = [
    { name: 'All moves', averageLoss: overallLoss },
    ...themes.map(({ theme, averageLoss }) => ({ name: THEME_TEXT[theme].name, averageLoss })),
  ];
  return (
    <details className="more">
      <summary>All the numbers</summary>
      <p>
        {shareOfGood(overall)} good moves: {overall.good} of {count(overall.decisions, 'move')} were the best or close to it.
      </p>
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
