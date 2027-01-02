import { type ReactNode, useMemo, useState } from 'react';
import { explain } from '../../application/explanation';
import { alignPlays } from '../../application/play-routes';
import type { GradedPlay } from '../../application/records';
import { BAR } from '../../domain/board';
import { checkerMoves, Play } from '../../domain/play';
import { Position } from '../../domain/position';
import { useRestartHold } from '../hooks/use-restart-hold';
import { BoardView } from './BoardView';
import { MoveArrows } from './MoveArrows';
import { Marks } from './Marks';
import { ComputerLine, MyLine } from './Player';
import { StillScene } from './StillScene';

interface PlayComparisonProps {
  readonly graded: GradedPlay;
  /** How my move was. */
  readonly verdict: string;
  readonly tone: 'good' | 'bad';
  /** What is below the switch. */
  readonly actions?: ReactNode;
  /** Leads on after my turn. The board then stays as low as it was in the turn, and this shares a row with the switch. */
  readonly next?: { readonly name: string; readonly onPress: () => void };
}

type View = 'played' | 'best' | 'why';

/**
 * Shows my move and the best move on one board, a tap apart. Each has one sentence and arrows for the
 * whole turn. A third view says why, in one sentence about the checkers that it marks. There are no numbers to study.
 */
export function PlayComparison({ graded, verdict, tone, actions, next }: PlayComparisonProps) {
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
  const picker = views.length > 1 && (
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
  );
  return (
    <StillScene
      status={verdict}
      tone={tone}
      note={views.map((each) => (
        // All are laid out in one place, and only one shows.
        <p key={each.view} className={`${each.look}${view === each.view ? '' : ' is-hidden'}`}>
          {each.sentence}
        </p>
      ))}
      controls={
        next ? (
          <div className="bottom-line is-shared">
            {picker}
            <div className="actions">
              <button type="button" className="primary" aria-label={next.name} onClick={next.onPress}>
                {picker ? (
                  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 12h16M13 5l7 7-7 7" />
                  </svg>
                ) : (
                  next.name
                )}
              </button>
            </div>
          </div>
        ) : (
          <>
            {picker}
            <div className="actions">{actions}</div>
          </>
        )
      }
    >
      {next && <ComputerLine board={result} />}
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
      {next && <MyLine board={result} />}
    </StillScene>
  );
}
