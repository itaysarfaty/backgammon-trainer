import type { ReactNode } from 'react';
import { type Cost, type Explanation, outOf100 } from '../../application/explanation';
import type { GradedPlay } from '../../application/records';
import { count, formatEquity, formatPercent, formatPoints, THEME_TEXT } from '../format';
import { GamesPicture } from '../GamesPicture';

interface MoveCostProps {
  readonly graded: GradedPlay;
  readonly explanation: Explanation;
  readonly footnote: ReactNode;
}

/** What my move cost me, as one sentence and one picture. All the numbers are there after a tap. */
export function MoveCost({ graded, explanation: { cost, risk }, footnote }: MoveCostProps) {
  const [played, best] = [outOf100(cost.played), outOf100(cost.best)];
  const { isGood, name, tell } = COST_TEXT[cost.kind];
  const difference = Math.abs(best - played);
  return (
    <div className="cost">
      {graded.loss === 0 ? (
        <>
          <h3>You win about {count(outOf100(graded.played.evaluation.win), 'game')} in 100</h3>
          <GamesPicture count={outOf100(graded.played.evaluation.win)} name={COST_TEXT.win.name} isGood />
        </>
      ) : (
        <>
          <h3>{difference > 0 ? tell(difference) : 'You win about as often'}</h3>
          <GamesPicture
            count={Math.min(played, best)}
            name={name}
            lost={difference}
            lostName={isGood ? 'lost by this move' : 'added by this move'}
            isGood={isGood}
          />
        </>
      )}
      <details
        className="more"
        onToggle={({ currentTarget }) => {
          if (currentTarget.open) currentTarget.scrollIntoView();
        }}
      >
        <summary>All the numbers</summary>
        <AllNumbers graded={graded} risk={risk} />
        {footnote && (
          <section>
            <h4>This game</h4>
            <p className="soft">{footnote}</p>
          </section>
        )}
      </details>
    </div>
  );
}

interface CostText {
  /** Whether the outcome is one that I want. */
  readonly isGood: boolean;
  readonly name: string;
  /** Says how many games out of 100 the move cost. */
  readonly tell: (games: number) => string;
}

const COST_TEXT: Record<Cost['kind'], CostText> = {
  win: { isGood: true, name: 'you win', tell: (games) => `You lose ${games} more ${games === 1 ? 'game' : 'games'} in every 100` },
  'win double': { isGood: true, name: 'you win double', tell: (games) => `You win double in ${games} fewer of 100 games` },
  'lose double': { isGood: false, name: 'you lose double', tell: (games) => `You lose double in ${games} more of 100 games` },
  'win triple': { isGood: true, name: 'you win triple', tell: (games) => `You win triple in ${games} fewer of 100 games` },
  'lose triple': { isGood: false, name: 'you lose triple', tell: (games) => `You lose triple in ${games} more of 100 games` },
};

function AllNumbers({ graded, risk }: { graded: GradedPlay; risk: Explanation['risk'] }) {
  const { played, best, loss, theme } = graded;
  const isBest = loss === 0;
  const { name, meaning } = THEME_TEXT[theme];
  const row = (label: string, mine: string, other: string) => (
    <tr>
      <th scope="row">{label}</th>
      <td>{mine}</td>
      {!isBest && <td>{other}</td>}
    </tr>
  );
  const rowOf = (label: string, format: (move: GradedPlay['played']) => string) => row(label, format(played), format(best));
  return (
    <>
      <section>
        <table>
          <thead>
            <tr>
              <td>
                <h4>Chances</h4>
              </td>
              <th scope="col">Your move</th>
              {!isBest && <th scope="col">Best move</th>}
            </tr>
          </thead>
          <tbody>
            {rowOf('You win', ({ evaluation }) => formatPercent(evaluation.win))}
            {rowOf('You win double', ({ evaluation }) => formatPercent(evaluation.winGammon))}
            {rowOf('You lose double', ({ evaluation }) => formatPercent(evaluation.loseGammon))}
            {row('You can be captured', formatPercent(risk.played), formatPercent(risk.best))}
          </tbody>
        </table>
        <p className="soft">A game counts double when the loser hasn’t taken any checkers off yet. “You can be captured” is how many of the computer’s rolls do it.</p>
      </section>
      <section>
        <h4>Points</h4>
        <table>
          <tbody>{rowOf('Average per game', ({ evaluation }) => formatEquity(evaluation.equity))}</tbody>
        </table>
        <p className="soft">
          What you would win or lose per game from here{isBest ? '' : `. Your move cost you ${formatPoints(loss)}`}.
        </p>
      </section>
      {/* A mixed position has nothing to say about itself. */}
      {theme !== 'other' && (
        <section>
          <h4>Position</h4>
          <p className="soft">
            {name}. {meaning}
          </p>
        </section>
      )}
    </>
  );
}
