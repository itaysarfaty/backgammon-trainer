import type { Evaluation } from '../../application/engine';
import { explain } from '../../application/explanation';
import type { GradedPlay } from '../../application/records';
import type { Step } from '../../domain/board';
import { formatPlay } from '../../domain/play';
import { Position } from '../../domain/position';
import { formatEquity, formatLoss, formatPercent } from '../format';
import { BoardView } from './BoardView';
import { DiceView } from './DiceView';

/** Shows my play and the best play on the board, with the numbers behind the difference. */
export function PlayComparison({ graded }: { graded: GradedPlay }) {
  const position = Position.fromData(graded.position);
  const isBest = graded.loss === 0;
  return (
    <div className="comparison">
      <p>
        <DiceView dice={position.dice} /> <span className="tag">{graded.theme}</span>{' '}
        {!isBest && <strong>You lost {formatLoss(graded.loss)} points.</strong>}
      </p>
      <p>{explain(graded)}</p>
      <PlayFigure title="Your play" position={position} steps={graded.played.steps} />
      {!isBest && <PlayFigure title="Best play" position={position} steps={graded.best.steps} />}
      <table>
        <caption>Engine estimates</caption>
        <thead>
          <tr>
            <th scope="col">Chance</th>
            <th scope="col">Yours</th>
            {!isBest && <th scope="col">Best</th>}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ name, format }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{format(graded.played.evaluation)}</td>
              {!isBest && <td>{format(graded.best.evaluation)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ROWS: readonly { name: string; format: (evaluation: Evaluation) => string }[] = [
  { name: 'Win', format: ({ win }) => formatPercent(win) },
  { name: 'Win a gammon', format: ({ winGammon }) => formatPercent(winGammon) },
  { name: 'Lose a gammon', format: ({ loseGammon }) => formatPercent(loseGammon) },
  { name: 'Equity', format: ({ equity }) => formatEquity(equity) },
];

function PlayFigure({ title, position, steps }: { title: string; position: Position; steps: readonly Step[] }) {
  const notation = formatPlay(position.board, position.side, steps);
  return (
    <figure>
      <figcaption>
        {title}: <strong>{notation}</strong>
      </figcaption>
      <BoardView board={position.board} label={`${title}: ${notation}`} arrows={steps} />
    </figure>
  );
}
