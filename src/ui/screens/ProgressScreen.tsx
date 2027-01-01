import { useState } from 'react';
import { type Advice, adviseOn } from '../../application/advice';
import { type MoveSummary, reportProgress } from '../../application/progress-report';
import { PlayComparison } from '../board/PlayComparison';
import { TipDrawing } from '../board/TipDrawing';
import { gradeName } from '../format';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';
import { HABIT_NAME, tipFor } from '../tips';

export function ProgressScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => {
    const decisions = await storage.listDecisions();
    return { overall: reportProgress(decisions).overall, advice: adviseOn(decisions) };
  });
  return (
    <section aria-label="Progress">
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your progress could not be loaded" tone="bad" />}
      {loaded.status === 'loaded' && <Report {...loaded.value} />}
    </section>
  );
}

/** One thing to work on. How I'm doing takes one line, and there is nothing else to read. */
function Report({ overall, advice }: { overall: MoveSummary; advice: Advice }) {
  const [showsExample, setShowsExample] = useState(false);
  if (overall.decisions === 0) {
    return <Headline title="Nothing to show yet" note="Play a few moves, and you’ll see what to work on." />;
  }
  const { next, example, improving } = advice;
  if (showsExample && example) {
    return (
      <PlayComparison
        graded={example}
        title={gradeName(example.loss)}
        tone="bad"
        actions={
          <button
            type="button"
            className="primary"
            onClick={() => {
              setShowsExample(false);
            }}
          >
            Back
          </button>
        }
      />
    );
  }
  const tip = next && tipFor(next);
  return (
    <div className="progress">
      <Score {...overall} />
      {improving && <p className="improving">You’re getting better at {HABIT_NAME[improving]}.</p>}
      {tip ? (
        <section aria-label="Work on this">
          <h3>Work on this</h3>
          <h2>{tip.todo}</h2>
          <p>{tip.when}</p>
          <TipDrawing drawing={tip.drawing} />
        </section>
      ) : (
        <section aria-label="Work on this">
          <h2>Keep playing</h2>
          <p>After a few more mistakes, you’ll see the one thing to work on.</p>
        </section>
      )}
      {example && (
        <div className="actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setShowsExample(true);
            }}
          >
            See where you missed it
          </button>
        </div>
      )}
    </div>
  );
}

/** The share of good moves, as ten small circles and a few words. */
function Score({ good, decisions }: MoveSummary) {
  const inTen = Math.round((good / decisions) * 10);
  const text = () => {
    if (good === decisions) return 'All your moves are good so far';
    if (inTen === 10) return 'Nearly all your moves are good';
    return inTen === 0 ? 'Few of your moves are good yet' : `${inTen} in 10 of your moves are good`;
  };
  return (
    <div className="score">
      <div aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <i key={index} className={index < inTen ? 'good' : undefined} />
        ))}
      </div>
      <p>{text()}</p>
    </div>
  );
}
