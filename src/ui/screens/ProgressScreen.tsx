import { type ReactNode, useState } from 'react';
import { type Advice, adviseOn } from '../../application/advice';
import type { SkillReport } from '../../application/skills';
import { findTrend, type Trend } from '../../application/trend';
import { config } from '../../config';
import { PlayComparison } from '../board/PlayComparison';
import { TipDrawing } from '../board/TipDrawing';
import { Buttons, type ButtonsProps } from '../Buttons';
import { count, gradeName } from '../format';
import { Headline } from '../Headline';
import { ScreenTitle } from '../ScreenTitle';
import { useLoaded } from '../hooks/use-loaded';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';
import { LEVEL_NAME, SKILL_NAME, type Tip, tipFor } from '../tips';
import { inTen, TrendLine } from '../TrendLine';
import { PracticeView } from './PracticeView';

export function ProgressScreen() {
  const { storage, practice } = useServices();
  const loaded = useLoaded(async () => {
    const decisions = await storage.listDecisions();
    const advice = adviseOn(decisions);
    const canPractice = advice.next !== null && (await practice.canStart(advice.next));
    return { trend: findTrend(decisions), advice, canPractice };
  });
  return (
    <section aria-label="Progress">
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your progress could not be loaded" />}
      {loaded.status === 'loaded' && <Report {...loaded.value} />}
    </section>
  );
}

type View = 'overview' | 'tip' | 'example';

interface ReportProps {
  readonly trend: Trend;
  readonly advice: Advice;
  /** Whether there are enough boards about what comes next. */
  readonly canPractice: boolean;
}

/** Am I getting better, what am I good at, and what comes next? The last one opens its tip, and that my own mistake. */
function Report({ trend, advice: { skills, next, example }, canPractice }: ReportProps) {
  const { practice } = useServices();
  const round = useStore(practice.round);
  // After a round I'm back at the tip that it was about.
  const [view, setView] = useState<View>(round ? 'tip' : 'overview');
  if (round) return <PracticeView round={round} />;
  if (trend.games === 0) {
    return <Headline title="Nothing to show yet" note="Play a few moves, and you’ll see how you’re doing." />;
  }
  const open = (to: View) => () => {
    setView(to);
  };
  if (view === 'example' && example) {
    return (
      <>
        <ScreenTitle title="Where you missed it" />
        <PlayComparison graded={example} verdict={gradeName(example.loss)} back={{ name: 'Back', onPress: open('tip') }} />
      </>
    );
  }
  const tip = next && tipFor(next);
  if (view === 'tip' && tip) {
    const back = { name: 'Back', onPress: open('overview') };
    return (
      <TipPage
        tip={tip}
        more={
          example && (
            <button type="button" className="in-text" onClick={open('example')}>
              See where you missed it
            </button>
          )
        }
        buttons={
          canPractice
            ? {
                back,
                main: {
                  name: 'Practice',
                  onPress: () => {
                    practice.start(next);
                  },
                },
              }
            : { main: back }
        }
      />
    );
  }
  return (
    <div className="progress">
      <Overall {...trend} />
      <Skills skills={skills} />
      <section aria-label="Work on next">
        <h3>Work on next</h3>
        {tip ? (
          <button
            type="button"
            className="next"
            onClick={open('tip')}
          >
            {tip.todo}
          </button>
        ) : (
          <p>After a few more games, you’ll see it here.</p>
        )}
      </section>
    </div>
  );
}

function Overall({ games, shares, direction }: Trend) {
  const [first] = shares;
  const now = shares.at(-1);
  if (first === undefined || now === undefined) {
    const { minGames } = config.trend;
    return (
      <section aria-label="Overall">
        <h2>Still getting to know you</h2>
        <p>Play {count(minGames - games, 'more game')} to see if you’re getting better.</p>
        <div className="games-left" aria-hidden="true">
          {Array.from({ length: minGames }, (_, index) => (
            <i key={index} className={index < games ? 'good' : undefined} />
          ))}
        </div>
      </section>
    );
  }
  const title = { up: 'You’re getting better', steady: 'You’re holding steady', down: 'It’s been harder lately' };
  return (
    <section aria-label="Overall">
      <h2>{title[direction]}</h2>
      <p>
        You make {inTen(now)} good moves in every 10
        {inTen(now) === inTen(first) ? '' : `. You started at ${inTen(first)}`}.
      </p>
      <TrendLine shares={shares} />
      <p className="meaning">A good move is the best one, or very close to it.</p>
    </section>
  );
}

function Skills({ skills }: { skills: readonly SkillReport[] }) {
  return (
    <section aria-label="Your skills">
      <h3>Your skills</h3>
      <dl>
        {skills.map(({ skill, level }) => (
          <div key={skill}>
            <dt>{SKILL_NAME[skill]}</dt>
            <dd className={level?.replace(' ', '-')}>{level ? LEVEL_NAME[level] : 'Play more'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface TipPageProps {
  readonly tip: Tip;
  /** Follows the tip's last sentence. */
  readonly more: ReactNode;
  readonly buttons: ButtonsProps;
}

function TipPage({ tip: { todo, when, drawing }, more, buttons }: TipPageProps) {
  return (
    <div className="progress tip">
      <section aria-label="Work on next">
        <h2>{todo}</h2>
        <p>
          {when} {more}
        </p>
        <TipDrawing drawing={drawing} />
      </section>
      <div className="actions">
        <Buttons {...buttons} />
      </div>
    </div>
  );
}
