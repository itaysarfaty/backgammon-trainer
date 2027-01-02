import { type ComponentProps, useState } from 'react';
import { type GameReview, reviewGames } from '../../application/game-review';
import { config } from '../../config';
import { PlayComparison } from '../board/PlayComparison';
import { count, formatResult, gradeName } from '../format';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';

export function ReviewScreen() {
  const { storage } = useServices();
  const loaded = useLoaded(async () => reviewGames(await storage.listFinishedGames(), await storage.listDecisions()));
  return (
    <section aria-label="Review">
      {loaded.status === 'loading' && <Headline title="Loading…" />}
      {loaded.status === 'failed' && <Headline title="Your games could not be loaded" />}
      {loaded.status === 'loaded' && <Reviews reviews={loaded.value} />}
    </section>
  );
}

function Reviews({ reviews }: { reviews: readonly GameReview[] }) {
  const [chosenId, setChosenId] = useState(reviews[0]?.id);
  const [index, setIndex] = useState(0);
  const chosen = reviews.find(({ id }) => id === chosenId);
  if (!chosen) {
    return (
      <Headline
        title="No finished games yet"
        note={`When you finish a game, its ${config.feedback.reviewSize} biggest mistakes appear here.`}
      />
    );
  }
  const { worst } = chosen;
  const isLast = index === worst.length - 1;
  return (
    <>
      <header className="game-title">
        <label className="field">
          <span className="visually-hidden">Game</span>
          <select
            value={chosenId}
            onChange={(event) => {
              setChosenId(event.target.value);
              setIndex(0);
            }}
          >
            {reviews.map((review) => (
              <option key={review.id} value={review.id}>
                {nameGame(review)}
              </option>
            ))}
          </select>
        </label>
        {worst.length > 1 && (
          <span role="status">
            <span className="visually-hidden">Mistake </span>
            {index + 1} of {worst.length}
          </span>
        )}
      </header>
      <Mistake
        key={`${chosen.id}:${index}`}
        review={chosen}
        index={index}
        next={
          worst.length > 1
            ? {
                name: isLast ? 'First mistake' : 'Next mistake',
                onPress: () => {
                  setIndex(isLast ? 0 : index + 1);
                },
              }
            : undefined
        }
      />
    </>
  );
}

interface MistakeProps {
  readonly review: GameReview;
  readonly index: number;
  readonly next: ComponentProps<typeof PlayComparison>['next'];
}

/** One of a game's costliest mistakes. */
function Mistake({ review: { worst, summary }, index, next }: MistakeProps) {
  const mistake = worst[index];
  if (!mistake) {
    const result =
      summary.decisions > 0 && `${summary.good} of your ${count(summary.decisions, 'move')} in this game were good.`;
    return <Headline title="No real mistakes" note={result} />;
  }
  return <PlayComparison graded={mistake} verdict={gradeName(mistake.loss)} tone="bad" next={next} />;
}

function nameGame({ finishedAt, result }: GameReview): string {
  const when = new Date(finishedAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
  return result ? `${formatResult(result).title}, ${when}` : when;
}
