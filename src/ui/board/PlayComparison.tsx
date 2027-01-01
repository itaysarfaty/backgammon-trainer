import { type ReactNode, useMemo, useState } from 'react';
import { explain } from '../../application/explanation';
import { differenceOf, type MoveDifference, sharedDie } from '../../application/move-difference';
import type { GradedPlay } from '../../application/records';
import { Board } from '../../domain/board';
import type { Dice } from '../../domain/dice';
import { formatPlay, Play } from '../../domain/play';
import { Position } from '../../domain/position';
import { formatEquity, formatPercent, formatPoints, THEME_TEXT } from '../format';
import { Headline } from '../Headline';
import { useRestartHold } from '../hooks/use-restart-hold';
import { BoardView } from './BoardView';
import { MoveArrows, RiskMarks } from './MoveArrows';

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
  const { lesson, reason, atRisk } = useMemo(() => explain(graded), [graded]);
  const position = Position.fromData(graded.position);
  const { board, side, dice } = position;
  const difference = isBest
    ? { shared: [], played: graded.played.steps, best: [] }
    : differenceOf(board, side, graded.played.steps, graded.best.steps);
  const result = Play.from(board, side, graded[shown].steps).result;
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
      {difference.shared.length > 0 && <p className="soft shared-note">{describeShared(difference, dice)}</p>}
      <div className={`shows-${isBest ? 'best' : shown}`}>
        <BoardView
          board={result}
          label={shown === 'best' ? 'The best move' : 'Your move'}
          roll={{ dice, isMine: true }}
        >
          <MoveArrows result={result} shared={difference.shared} steps={difference[shown]} />
          <RiskMarks points={atRisk[shown]} />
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

/** Says what I did right, and so why only a part of the move is in color. */
function describeShared(difference: MoveDifference, dice: Dice): string {
  const { shared, played } = difference;
  const die = sharedDie(difference, dice);
  if (die !== null) return `You played the ${die} right (gray). Only the ${die === dice.high ? dice.low : dice.high} differs.`;
  return `You played ${shared.length} of ${shared.length + played.length} right (gray). Only the rest differs.`;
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
