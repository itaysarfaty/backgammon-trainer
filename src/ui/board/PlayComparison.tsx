import { type ReactNode, useMemo, useState } from 'react';
import { explain } from '../../application/explanation';
import { alignPlays } from '../../application/play-routes';
import type { GradedPlay } from '../../application/records';
import { BAR } from '../../domain/board';
import { checkerMoves, Play } from '../../domain/play';
import { Position } from '../../domain/position';
import { Headline } from '../Headline';
import { useRestartHold } from '../hooks/use-restart-hold';
import { BoardView } from './BoardView';
import { MoveArrows } from './MoveArrows';
import { MoveCost } from './MoveCost';

interface PlayComparisonProps {
  readonly graded: GradedPlay;
  readonly title: string;
  readonly tone: 'good' | 'bad';
  /** The button that leads on. */
  readonly actions: ReactNode;
  /** A last line, below all the numbers. */
  readonly footnote?: ReactNode;
}

type Choice = 'played' | 'best';
type View = Choice | 'cost';

/**
 * Shows my move and the best move on one board, a tap apart. Each has one sentence and arrows for the
 * whole turn. What my move cost is a third view in the same place, so that nothing else has to move.
 */
export function PlayComparison({ graded, title, tone, actions, footnote }: PlayComparisonProps) {
  const isBest = graded.loss === 0;
  // After a restart, the game would go on without showing this again.
  useRestartHold(true);
  const [view, setView] = useState<View>(isBest ? 'played' : 'best');
  const explanation = useMemo(() => explain(graded), [graded]);
  const position = Position.fromData(graded.position);
  const { board, side, dice } = position;
  // Behind what it cost, the board only keeps their place.
  const shown = view === 'cost' ? 'played' : view;
  const steps = alignPlays(board, side, { played: graded.played.steps, best: graded.best.steps })[shown];
  // One arrow for each die. With a double that could be too many, so there it's one for each checker.
  const moves = dice.isDouble ? checkerMoves(steps) : steps;
  const result = Play.from(board, side, graded[shown].steps).result;
  const views: readonly { view: View; name: string; sentence: string; look: string }[] = [
    { view: 'played', name: 'Your move', sentence: explanation.played, look: isBest ? 'best' : 'played' },
    ...(isBest ? [] : [{ view: 'best' as const, name: 'Best move', sentence: explanation.best, look: 'best' }]),
    isBest
      ? { view: 'cost', name: 'Your chances', sentence: 'Your chances after this move.', look: 'cost-tab' }
      : { view: 'cost', name: 'Why', sentence: 'What your move cost you.', look: 'cost-tab' },
  ];
  return (
    <div className="scene comparison">
      <Headline title={title} tone={tone} />
      {/* All are laid out, so that the board stays put when another one shows. */}
      <div className="contrast" aria-live="polite">
        {views.map((each) => (
          <p key={each.view} className={`${each.look}${view === each.view ? '' : ' is-hidden'}`}>
            {each.sentence}
          </p>
        ))}
      </div>
      <div className={`stage shows-${isBest ? 'best' : shown}`}>
        <BoardView
          board={result}
          label={shown === 'best' ? 'The best move' : 'Your move'}
          roll={{ dice, isMine: true }}
          cameBack={moves.filter(({ from }) => from === BAR).length}
        >
          <MoveArrows result={result} moves={moves} />
        </BoardView>
        {view === 'cost' && <MoveCost graded={graded} explanation={explanation} footnote={footnote} />}
      </div>
      <div className="switch" role="group" aria-label="What to show">
        {views.map((each) => (
          <button
            key={each.view}
            type="button"
            className={each.look}
            aria-pressed={view === each.view}
            onClick={() => {
              setView(each.view);
            }}
          >
            {each.name}
          </button>
        ))}
      </div>
      <div className="actions">{actions}</div>
    </div>
  );
}
