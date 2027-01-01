import { useState } from 'react';
import { type GameReview, reviewGames } from '../../application/game-review';
import { config } from '../../config';
import { PlayComparison } from '../board/PlayComparison';
import { count, formatPoints, formatResult, gradeName } from '../format';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';

export function ReviewScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => reviewGames(await storage.listFinishedGames(), await storage.listDecisions()));
  return (
    <section aria-label="Review">
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your games could not be loaded" tone="bad" />}
      {loaded.status === 'loaded' && <Reviews reviews={loaded.value} />}
    </section>
  );
}

function Reviews({ reviews }: { reviews: readonly GameReview[] }) {
  const [chosenId, setChosenId] = useState(reviews[0]?.id);
  const chosen = reviews.find(({ id }) => id === chosenId);
  if (!chosen) {
    return (
      <Headline
        title="No finished games yet"
        note={`When you finish a game, its ${config.feedback.reviewSize} costliest mistakes appear here.`}
      />
    );
  }
  return (
    <>
      <label className="field">
        <span className="visually-hidden">Game</span>
        <select
          value={chosenId}
          onChange={(event) => {
            setChosenId(event.target.value);
          }}
        >
          {reviews.map((review) => (
            <option key={review.id} value={review.id}>
              {nameGame(review)}
            </option>
          ))}
        </select>
      </label>
      <Mistakes key={chosen.id} review={chosen} />
    </>
  );
}

/** Steps through a game's costliest mistakes, one at a time. */
function Mistakes({ review: { worst, average } }: { review: GameReview }) {
  const [index, setIndex] = useState(0);
  const summary =
    average.averageLoss !== null &&
    `Over ${count(average.decisions, 'move')} you lost ${formatPoints(average.averageLoss)} points per move.`;
  const mistake = worst[index];
  if (!mistake) return <Headline title="No real mistakes" note={summary} tone="good" />;

  const step = (by: number) => () => {
    setIndex(index + by);
  };
  return (
    <>
      <PlayComparison
        key={mistake.id}
        graded={mistake}
        title={worst.length > 1 ? `${gradeName(mistake.loss)}, ${index + 1} of ${worst.length}` : gradeName(mistake.loss)}
        tone="bad"
        actions={
          <>
            {index > 0 && (
              <button type="button" onClick={step(-1)}>
                Previous
              </button>
            )}
            {index < worst.length - 1 && (
              <button type="button" className="primary" onClick={step(1)}>
                Next mistake
              </button>
            )}
          </>
        }
      />
      <p className="soft">{summary}</p>
    </>
  );
}

function nameGame({ finishedAt, result }: GameReview): string {
  const when = new Date(finishedAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
  return result ? `${formatResult(result).title}, ${when}` : when;
}
