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
import { Marks } from './Marks';

interface PlayComparisonProps {
  readonly graded: GradedPlay;
  readonly title: string;
  readonly tone: 'good' | 'bad';
  /** The button that leads on. */
  readonly actions: ReactNode;
}

type View = 'played' | 'best' | 'why';

/**
 * Shows my move and the best move on one board, a tap apart. Each has one sentence and arrows for the
 * whole turn. A third view says why, in one sentence about the checkers that it marks. There are no numbers to study.
 */
export function PlayComparison({ graded, title, tone, actions }: PlayComparisonProps) {
  const isBest = graded.loss === 0;
  // After a restart, the game would go on without showing this again.
  useRestartHold(true);
  const [view, setView] = useState<View>(isBest ? 'played' : 'best');
  const { played, best, why } = useMemo(() => explain(graded), [graded]);
  const position = Position.fromData(graded.position);
  const { board, side, dice } = position;
  const shown = view === 'why' ? (why?.shows ?? 'played') : view;
  const steps = alignPlays(board, side, { played: graded.played.steps, best: graded.best.steps })[shown];
  // One arrow for each die. With a double that could be too many, so there it's one for each checker.
  const moves = dice.isDouble ? checkerMoves(steps) : steps;
  const result = Play.from(board, side, graded[shown].steps).result;
  const views: readonly { view: View; name: string; sentence: string; look: string }[] = [
    { view: 'played', name: 'Your move', sentence: played, look: isBest ? 'best' : 'played' },
    ...(isBest ? [] : [{ view: 'best' as const, name: 'Best move', sentence: best, look: 'best' }]),
    ...(why ? [{ view: 'why' as const, name: 'Why', sentence: why.sentence, look: 'why' }] : []),
  ];
  return (
    <div className="scene comparison">
      <Headline title={title} tone={tone} />
      <div className={`stage shows-${isBest ? 'best' : shown}`}>
        <BoardView
          board={result}
          label={shown === 'best' ? 'The best move' : 'Your move'}
          roll={{ dice, isMine: true }}
          cameBack={view === 'why' ? 0 : moves.filter(({ from }) => from === BAR).length}
        >
          {view === 'why' && why ? (
            <Marks board={result} marks={why.marks} tone={why.tone} />
          ) : (
            <MoveArrows result={result} moves={moves} />
          )}
        </BoardView>
      </div>
      {/* Right above the switch, so that it's read where I tap. All are laid out, so that the board stays put when another one shows. */}
      <div className="contrast" aria-live="polite">
        {views.map((each) => (
          <p key={each.view} className={`${each.look}${view === each.view ? '' : ' is-hidden'}`}>
            {each.sentence}
          </p>
        ))}
      </div>
      {views.length > 1 && (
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
      )}
      <div className="actions">{actions}</div>
    </div>
  );
}
