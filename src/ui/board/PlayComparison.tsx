import { type ReactNode, useState } from 'react';
import type { Evaluation } from '../../application/engine';
import { explain } from '../../application/explanation';
import type { GradedPlay } from '../../application/records';
import { formatPlay } from '../../domain/play';
import { Position } from '../../domain/position';
import { formatEquity, formatPercent, formatPoints, THEME_TEXT } from '../format';
import { Headline } from '../Headline';
import { BoardView } from './BoardView';
import { MoveArrows } from './MoveArrows';

interface PlayComparisonProps {
  readonly graded: GradedPlay;
  readonly title: string;
  readonly tone: 'good' | 'bad';
  /** The button that leads on. */
  readonly actions: ReactNode;
}

type Choice = 'played' | 'best';

/** Shows my move and the best move on one board, a tap apart, with the reason in a sentence. */
export function PlayComparison({ graded, title, tone, actions }: PlayComparisonProps) {
  const isBest = graded.loss === 0;
  const [shown, setShown] = useState<Choice>(isBest ? 'played' : 'best');
  const position = Position.fromData(graded.position);
  const choices: readonly { choice: Choice; name: string }[] = isBest
    ? [{ choice: 'played', name: 'Your move' }]
    : [
        { choice: 'played', name: 'Your move' },
        { choice: 'best', name: 'Best move' },
      ];
  return (
    <div className="comparison">
      <Headline
        title={title}
        tone={tone}
        note={
          <>
            {!isBest && <strong>You lost {formatPoints(graded.loss)} points. </strong>}
            {explain(graded)}
          </>
        }
      />
      <div className="switch" role="group" aria-label="Move shown on the board">
        {choices.map(({ choice, name }) => (
          <button
            key={choice}
            type="button"
            className={choice}
            aria-pressed={shown === choice}
            onClick={() => {
              setShown(choice);
            }}
          >
            {name} <strong>{formatPlay(position.board, position.side, graded[choice].steps)}</strong>
          </button>
        ))}
      </div>
      <div className={`shows-${isBest ? 'best' : shown}`}>
        <BoardView
          board={position.board}
          label={shown === 'best' ? 'The best move' : 'Your move'}
          roll={{ dice: position.dice, isMine: true }}
        >
          <MoveArrows board={position.board} steps={graded[shown].steps} />
        </BoardView>
      </div>
      <details>
        <summary>See the numbers</summary>
        <Numbers graded={graded} isBest={isBest} />
      </details>
      <div className="actions">{actions}</div>
    </div>
  );
}

const ROWS: readonly { name: string; format: (evaluation: Evaluation) => string }[] = [
  { name: 'Win', format: ({ win }) => formatPercent(win) },
  { name: 'Win a gammon', format: ({ winGammon }) => formatPercent(winGammon) },
  { name: 'Lose a gammon', format: ({ loseGammon }) => formatPercent(loseGammon) },
  { name: 'Average points', format: ({ equity }) => formatEquity(equity) },
];

function Numbers({ graded, isBest }: { graded: GradedPlay; isBest: boolean }) {
  const { name, meaning } = THEME_TEXT[graded.theme];
  return (
    <>
      <table>
        <thead>
          <tr>
            <th scope="col">Chance to</th>
            <th scope="col">Your move</th>
            {!isBest && <th scope="col">Best move</th>}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.name}>
              <th scope="row">{row.name}</th>
              <td>{row.format(graded.played.evaluation)}</td>
              {!isBest && <td>{row.format(graded.best.evaluation)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="soft">
        Average points is what you would win or lose per game from here. Position type: {name}. {meaning}.
      </p>
    </>
  );
}
