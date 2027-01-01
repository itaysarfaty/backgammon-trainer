import { type ReactNode, useMemo, useState } from 'react';
import { explain, type Explanation } from '../../application/explanation';
import { alignPlays } from '../../application/play-routes';
import type { GradedPlay } from '../../application/records';
import { BAR } from '../../domain/board';
import { checkerMoves, Play } from '../../domain/play';
import { Position } from '../../domain/position';
import { config } from '../../config';
import { Headline } from '../Headline';
import { useRestartHold } from '../hooks/use-restart-hold';
import { BoardView } from './BoardView';
import { ExposedCheckers } from './ExposedCheckers';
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
type View = Choice | 'why';

/**
 * Shows my move and the best move on one board, a tap apart. Each has one sentence and arrows for the
 * whole turn. Why mine was worse is a third view in the same place, so that nothing else has to move: the
 * checkers that it left open, marked on the board, or else what it cost.
 */
export function PlayComparison({ graded, title, tone, actions, footnote }: PlayComparisonProps) {
  const isBest = graded.loss === 0;
  // After a restart, the game would go on without showing this again.
  useRestartHold(true);
  const [view, setView] = useState<View>(isBest ? 'played' : 'best');
  const [showsCost, setShowsCost] = useState(false);
  const explanation = useMemo(() => explain(graded), [graded]);
  const { exposed } = explanation;
  const marksExposed = view === 'why' && exposed !== null && !showsCost;
  const position = Position.fromData(graded.position);
  const { board, side, dice } = position;
  // Behind what it cost, the board only keeps its place.
  const shown = view === 'why' ? 'played' : view;
  const steps = alignPlays(board, side, { played: graded.played.steps, best: graded.best.steps })[shown];
  // One arrow for each die. With a double that could be too many, so there it's one for each checker.
  const moves = dice.isDouble ? checkerMoves(steps) : steps;
  const result = Play.from(board, side, graded[shown].steps).result;
  const views: readonly { view: View; name: string; sentence: string; look: string }[] = [
    { view: 'played', name: 'Your move', sentence: explanation.played, look: isBest ? 'best' : 'played' },
    ...(isBest ? [] : [{ view: 'best' as const, name: 'Best move', sentence: explanation.best, look: 'best' }]),
    isBest
      ? { view: 'why', name: 'Your chances', sentence: 'Your chances after this move.', look: 'why' }
      : { view: 'why', name: 'Why', sentence: showsCost ? COST_SENTENCE : reasonOf(explanation), look: 'why' },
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
          {marksExposed ? <ExposedCheckers points={exposed.points} /> : <MoveArrows result={result} moves={moves} />}
        </BoardView>
        {view === 'why' && !marksExposed && <MoveCost graded={graded} explanation={explanation} footnote={footnote} />}
      </div>
      {/* It keeps its place in every view, so that the board doesn't change its size. */}
      {exposed && (
        <button
          type="button"
          className={`reveal${view === 'why' ? '' : ' is-hidden'}`}
          aria-expanded={showsCost}
          onClick={() => {
            setShowsCost(!showsCost);
          }}
        >
          What it cost you
        </button>
      )}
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

const COST_SENTENCE = 'What your move cost you.';

/** What to see in the picture below it. */
function reasonOf({ exposed, risk }: Explanation): string {
  if (exposed) {
    const which = exposed.points.length === 1 ? 'This checker' : `These ${exposed.points.length} checkers`;
    return `${which} can be captured${exposed.isAvoidable ? '' : ' more easily'}.`;
  }
  return risk.best - risk.played >= config.feedback.explainMinRisk ? 'Safer, but it isn’t worth it.' : COST_SENTENCE;
}
