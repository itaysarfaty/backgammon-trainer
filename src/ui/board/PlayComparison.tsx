import { type ReactNode, useMemo, useState } from 'react';
import { explain } from '../../application/explanation';
import type { GradedPlay } from '../../application/records';
import { Board } from '../../domain/board';
import { formatPlay } from '../../domain/play';
import { Position } from '../../domain/position';
import { formatEquity, formatPercent, formatPoints, THEME_TEXT } from '../format';
import { Headline } from '../Headline';
import { useRestartHold } from '../hooks/use-restart-hold';
import { BoardView } from './BoardView';
import { MoveArrows } from './MoveArrows';

interface PlayComparisonProps {
  readonly graded: GradedPlay;
  readonly title: string;
  readonly tone: 'good' | 'bad';
  /** The button that leads on. */
  readonly actions: ReactNode;
  /** A last line, above the buttons. */
  readonly footnote?: ReactNode;
}

type Choice = 'played' | 'best';

/** Shows my move and the best move on one board, a tap apart, with the reason in a sentence. */
export function PlayComparison({ graded, title, tone, actions, footnote }: PlayComparisonProps) {
  const isBest = graded.loss === 0;
  // After a restart, the game would go on without showing this again.
  useRestartHold(true);
  const [shown, setShown] = useState<Choice>(isBest ? 'played' : 'best');
  const { lesson, reason } = useMemo(() => explain(graded), [graded]);
  const position = Position.fromData(graded.position);
  const choices: readonly { choice: Choice; name: string }[] = isBest
    ? [{ choice: 'played', name: 'Your move' }]
    : [
        { choice: 'played', name: 'Your move' },
        { choice: 'best', name: 'Best move' },
      ];
  return (
    <div className="scene comparison">
      <Headline
        title={title}
        tone={tone}
        note={
          <>
            {lesson && <strong>{lesson} </strong>}
            {reason}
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
            {name}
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
      <details
        onToggle={({ currentTarget }) => {
          // On a phone the numbers would open below the fold.
          if (currentTarget.open) currentTarget.scrollIntoView({ behavior: 'smooth' });
        }}
      >
        <summary>See the numbers</summary>
        <Numbers graded={graded} isBest={isBest} />
      </details>
      {footnote && <p className="soft footnote">{footnote}</p>}
      <div className="actions">{actions}</div>
    </div>
  );
}

type Row = readonly [name: string, format: (move: GradedPlay['played'], graded: GradedPlay) => string];

const ROWS: readonly Row[] = [
  ['You win', ({ evaluation }) => formatPercent(evaluation.win)],
  ['You win double', ({ evaluation }) => formatPercent(evaluation.winGammon)],
  ['You lose double', ({ evaluation }) => formatPercent(evaluation.loseGammon)],
  ['Average points', ({ evaluation }) => formatEquity(evaluation.equity)],
  [
    'In backgammon notation',
    ({ steps }, { position: { board, side } }) => formatPlay(Board.fromData(board), side, steps),
  ],
];

function Numbers({ graded, isBest }: { graded: GradedPlay; isBest: boolean }) {
  const { name, meaning } = THEME_TEXT[graded.theme];
  return (
    <>
      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">Your move</th>
            {!isBest && <th scope="col">Best move</th>}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([rowName, format]) => (
            <tr key={rowName}>
              <th scope="row">{rowName}</th>
              <td>{format(graded.played, graded)}</td>
              {!isBest && <td>{format(graded.best, graded)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="soft">
        A game counts double when the loser hasn’t taken any checkers off yet. Average points is what you would win or
        lose per game from here{isBest ? '' : `, and your move cost you ${formatPoints(graded.loss)}`}.
      </p>
      <p className="soft">
        This kind of position: {name}. {meaning}.
      </p>
    </>
  );
}
