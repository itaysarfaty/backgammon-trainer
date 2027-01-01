import { useState } from 'react';
import { type GameReview, reviewGames } from '../../application/game-review';
import { config } from '../../config';
import { PlayComparison } from '../board/PlayComparison';
import { count, formatLoss, formatResult } from '../format';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';

export function ReviewScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => reviewGames(await storage.listFinishedGames(), await storage.listDecisions()));
  return (
    <section aria-label="Review">
      <h2>Review</h2>
      {loaded.status === 'loading' && <p role="status">Loading…</p>}
      {loaded.status === 'failed' && <p role="alert">Your games could not be loaded.</p>}
      {loaded.status === 'loaded' && <Reviews reviews={loaded.value} />}
    </section>
  );
}

function Reviews({ reviews }: { reviews: readonly GameReview[] }) {
  const [chosenId, setChosenId] = useState(reviews[0]?.id);
  const chosen = reviews.find(({ id }) => id === chosenId);
  if (!chosen) return <p>Finish a game to review its costliest mistakes here.</p>;

  const { result, average, worst } = chosen;
  return (
    <>
      <label className="field">
        Game
        <select
          value={chosenId}
          onChange={(event) => {
            setChosenId(event.target.value);
          }}
        >
          {reviews.map(({ id, finishedAt }) => (
            <option key={id} value={id}>
              {new Date(finishedAt).toLocaleString()}
            </option>
          ))}
        </select>
      </label>
      <p>
        {result && formatResult(result)}{' '}
        {average.averageLoss !== null &&
          `You lost ${formatLoss(average.averageLoss)} points per decision over ${count(average.decisions, 'decision')}.`}
      </p>
      {worst.length === 0 && <p>You made no mistake worth {config.feedback.mistakeLoss} points or more.</p>}
      {worst.map((decision, index) => (
        <article key={decision.id}>
          <h3>
            Mistake {index + 1} of {worst.length}
          </h3>
          <PlayComparison graded={decision} />
        </article>
      ))}
    </>
  );
}
