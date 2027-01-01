import { useState } from 'react';
import { config } from '../../config';
import { costliestMistakes } from '../../application/game-review';
import { reportProgress } from '../../application/progress-report';
import type { Decision, FinishedGame } from '../../application/records';
import { Game } from '../../domain/game';
import { PlayComparison } from '../board/PlayComparison';
import { count, formatLoss, formatResult } from '../format';
import { useLoaded } from '../hooks/use-loaded';
import { useServices } from '../services';

export function ReviewScreen() {
  const { games, mistakes } = useServices();
  const loaded = useLoaded(() => Promise.all([games.listFinished(), mistakes.listDecisions()]));
  return (
    <section aria-label="Review">
      <h2>Review</h2>
      {loaded.status === 'loading' && <p role="status">Loading…</p>}
      {loaded.status === 'failed' && <p role="alert">Your games could not be loaded.</p>}
      {loaded.status === 'loaded' && <GameReview finished={loaded.value[0]} decisions={loaded.value[1]} />}
    </section>
  );
}

interface GameReviewProps {
  readonly finished: readonly FinishedGame[];
  readonly decisions: readonly Decision[];
}

function GameReview({ finished, decisions }: GameReviewProps) {
  const games = finished.toSorted((a, b) => b.finishedAt - a.finishedAt);
  const [chosenId, setChosenId] = useState(games[0]?.game.id);
  const chosen = games.find(({ game }) => game.id === chosenId);
  if (!chosen) return <p>Finish a game to review its costliest mistakes here.</p>;

  const { result } = Game.fromData(chosen.game);
  const own = decisions.filter(({ gameId }) => gameId === chosen.game.id);
  const { averageLoss } = reportProgress(own).overall;
  const worst = costliestMistakes(decisions, chosen.game.id);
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
          {games.map(({ game, finishedAt }) => (
            <option key={game.id} value={game.id}>
              {new Date(finishedAt).toLocaleString()}
            </option>
          ))}
        </select>
      </label>
      <p>
        {result && formatResult(result)}{' '}
        {averageLoss !== null &&
          `You lost ${formatLoss(averageLoss)} points per decision over ${count(own.length, 'decision')}.`}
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
