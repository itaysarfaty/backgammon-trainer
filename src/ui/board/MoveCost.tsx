import type { ReactNode } from 'react';
import { type Cost, type Explanation, outOf100 } from '../../application/explanation';
import type { GradedPlay } from '../../application/records';
import { config } from '../../config';
import { Board } from '../../domain/board';
import { formatPlay } from '../../domain/play';
import { formatEquity, formatPercent, formatPoints, THEME_TEXT } from '../format';

interface MoveCostProps {
  readonly graded: GradedPlay;
  readonly explanation: Explanation;
  readonly footnote: ReactNode;
}

/** What my move cost me, in words with a picture as proof. All the numbers are there after a tap. */
export function MoveCost({ graded, explanation: { cost, risk }, footnote }: MoveCostProps) {
  const isBest = graded.loss === 0;
  const text = COST_TEXT[cost.kind];
  const isWorse = outOf100(cost.played) !== outOf100(cost.best);
  const saferBy = risk.best - risk.played;
  return (
    <div className="cost">
      {isBest ? (
        <>
          <Fact title="How often you win" meaning={COST_TEXT.win.meaning} played={graded.played.evaluation.win} />
          <Fact title="How often you can be captured" meaning={RISK_MEANING} played={risk.played} />
        </>
      ) : (
        <>
          <Fact title={isWorse ? text.title : 'You win about as often'} meaning={text.meaning} {...cost} />
          {Math.abs(saferBy) >= config.feedback.explainMinRisk && (
            <Fact
              title={saferBy < 0 ? 'You’re easier to capture' : 'You’re safer, but it isn’t worth it'}
              meaning={RISK_MEANING}
              {...risk}
            />
          )}
        </>
      )}
      <details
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

const COST_TEXT: Record<Cost['kind'], { readonly title: string; readonly meaning: string }> = {
  win: { title: 'You win less often', meaning: 'Games you’d win from here, out of 100' },
  'win double': {
    title: 'You win double less often',
    meaning: 'Games out of 100 you’d win before the computer takes any checker off. Those count double.',
  },
  'lose double': {
    title: 'You lose double more often',
    meaning: 'Games out of 100 you’d lose before you take any checker off. Those count double.',
  },
  'win triple': { title: 'You win triple less often', meaning: 'Games out of 100 you’d win by so much that they count triple' },
  'lose triple': { title: 'You lose triple more often', meaning: 'Games out of 100 you’d lose by so much that they count triple' },
};

const RISK_MEANING = 'Computer rolls that capture you, out of 100';

interface FactProps {
  readonly title: string;
  readonly meaning: string;
  readonly played: number;
  /** Left out when my move was the best. */
  readonly best?: number;
}

function Fact({ title, meaning, played, best }: FactProps) {
  return (
    <section className="fact">
      <h3>{title}</h3>
      <dl>
        <Bar name="Your move" look={best === undefined ? 'best' : 'played'} share={played} />
        {best !== undefined && <Bar name="Best move" look="best" share={best} />}
      </dl>
      <p>{meaning}</p>
    </section>
  );
}

function Bar({ name, look, share }: { name: string; look: 'played' | 'best'; share: number }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd className={`share ${look}`} style={{ backgroundSize: `${share * 100}% 100%` }} aria-hidden="true" />
      <dd className={`figure ${look}`}>{outOf100(share)}</dd>
    </div>
  );
}

function AllNumbers({ graded, risk }: { graded: GradedPlay; risk: Explanation['risk'] }) {
  const { played, best, loss, theme } = graded;
  const isBest = loss === 0;
  const { name, meaning } = THEME_TEXT[theme];
  const { board, side } = graded.position;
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
        <p className="soft">A game counts double when the loser hasn’t taken any checkers off yet.</p>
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
      <section>
        <h4>Position</h4>
        <table>
          <tbody>{rowOf('In backgammon notation', ({ steps }) => formatPlay(Board.fromData(board), side, steps))}</tbody>
        </table>
        <p className="soft">
          {name}. {meaning}
        </p>
      </section>
    </>
  );
}
