import type { ReactNode } from 'react';
import type { Explanation } from '../../application/explanation';
import type { GradedPlay } from '../../application/records';
import { Board } from '../../domain/board';
import { formatPlay } from '../../domain/play';
import { formatEquity, formatPercent, formatPoints, formatShares, THEME_TEXT } from '../format';

interface ComparisonNumbersProps {
  readonly graded: GradedPlay;
  readonly risk: Explanation['risk'];
  readonly footnote: ReactNode;
}

/** My move and the best one in numbers: the two that say most, and the rest after a tap. */
export function ComparisonNumbers({ graded, risk, footnote }: ComparisonNumbersProps) {
  const { played, best, loss, theme } = graded;
  const isBest = loss === 0;
  const { name, meaning } = THEME_TEXT[theme];
  const { board, side } = graded.position;
  const row = (label: string, format: (move: GradedPlay['played']) => string) => (
    <Row label={label} values={(isBest ? [played] : [played, best]).map(format)} />
  );
  const shares = (mine: number, other: number) => formatShares(isBest ? [mine] : [mine, other]);
  return (
    <div className="numbers">
      <table className="main-numbers">
        <thead>
          <tr>
            <td />
            <th scope="col" className={isBest ? 'best' : 'played'}>
              Your move
            </th>
            {!isBest && (
              <th scope="col" className="best">
                Best move
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          <Row label="You win" values={shares(played.evaluation.win, best.evaluation.win)} />
          {risk.played + risk.best > 0 && <Row label="You can be captured" values={shares(risk.played, risk.best)} />}
        </tbody>
      </table>
      <details>
        <summary>More numbers</summary>
        <table>
          <tbody>
            {row('You win double', ({ evaluation }) => formatPercent(evaluation.winGammon))}
            {row('You lose double', ({ evaluation }) => formatPercent(evaluation.loseGammon))}
            {row('Average points', ({ evaluation }) => formatEquity(evaluation.equity))}
            {row('In backgammon notation', ({ steps }) => formatPlay(Board.fromData(board), side, steps))}
          </tbody>
        </table>
        <p className="soft">
          A game counts double when the loser hasn’t taken any checkers off yet. Average points is what you would win
          or lose per game from here{isBest ? '' : `, and your move cost you ${formatPoints(loss)}`}.
        </p>
        <p className="soft">
          This kind of position: {name}. {meaning}
        </p>
      </details>
      {footnote && <p className="soft">{footnote}</p>}
    </div>
  );
}

function Row({ label, values }: { label: string; values: readonly string[] }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {values.map((value, index) => (
        <td key={index}>{value}</td>
      ))}
    </tr>
  );
}
