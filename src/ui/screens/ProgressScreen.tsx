import { type ReactNode, useState } from 'react';
import { type Advice, adviseOn } from '../../application/advice';
import type { SkillReport } from '../../application/skills';
import { findTrend, type Trend } from '../../application/trend';
import { config } from '../../config';
import { PlayComparison } from '../board/PlayComparison';
import { TipDrawing } from '../board/TipDrawing';
import { count, gradeName } from '../format';
import { Headline } from '../Headline';
import { ScreenTitle } from '../ScreenTitle';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';
import { LEVEL_NAME, SKILL_NAME, type Tip, tipFor } from '../tips';
import { inTen, TrendLine } from '../TrendLine';

export function ProgressScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => {
    const decisions = await storage.listDecisions();
    return { trend: findTrend(decisions), advice: adviseOn(decisions) };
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

/** Am I getting better, what am I good at, and what comes next? The last one opens its tip, and that my own mistake. */
function Report({ trend, advice: { skills, next, example } }: { trend: Trend; advice: Advice }) {
  const [view, setView] = useState<View>('overview');
  if (trend.games === 0) {
    return <Headline title="Nothing to show yet" note="Play a few moves, and you’ll see how you’re doing." />;
  }
  const button = (name: string, to: View, className?: string) => (
    <button
      type="button"
      className={className}
      onClick={() => {
        setView(to);
      }}
    >
      {name}
    </button>
  );
  if (view === 'example' && example) {
    return (
      <>
        <ScreenTitle title="Where you missed it" />
        <PlayComparison
          graded={example}
          verdict={gradeName(example.loss)}
          tone="bad"
          next={{
            name: 'Back',
            onPress: () => {
              setView('tip');
            },
          }}
        />
      </>
    );
  }
  const tip = next && tipFor(next);
  if (view === 'tip' && tip) {
    return (
      <TipPage tip={tip}>
        {button('Back', 'overview')}
        {example && button('See where you missed it', 'example', 'primary')}
      </TipPage>
    );
  }
  return (
    <div className="progress">
      <Overall {...trend} />
      <Skills skills={skills} />
      <section aria-label="Work on next">
        <h3>Work on next</h3>
        {tip ? button(tip.todo, 'tip', 'next') : <p>After a few more games, you’ll see it here.</p>}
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
        You make {inTen(now)} good moves in every 10{inTen(now) === inTen(first) ? '' : `. You started at ${inTen(first)}`}.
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

function TipPage({ tip: { todo, when, drawing }, children }: { tip: Tip; children: ReactNode }) {
  return (
    <div className="progress tip">
      <section aria-label="Work on next">
        <h2>{todo}</h2>
        <p>{when}</p>
        <TipDrawing drawing={drawing} />
      </section>
      <div className="actions">{children}</div>
    </div>
  );
}
