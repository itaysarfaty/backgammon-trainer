import { useMemo, useState } from 'react';
import { explain } from '../../application/explanation';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { alignPlays } from '../../application/play-routes';
import type { GradedPlay } from '../../application/records';
import { BAR } from '../../domain/board';
import { checkerMoves, Play } from '../../domain/play';
import { Position } from '../../domain/position';
import { useRestartHold } from '../hooks/use-restart-hold';
import { BoardView } from './BoardView';
import { Marks } from './Marks';
import { MoveArrows } from './MoveArrows';
import { Player } from './Player';
import { StillScene } from './StillScene';

interface Pages {
  readonly index: number;
  readonly count: number;
  readonly onChange: (index: number) => void;
}

interface PlayComparisonProps {
  readonly graded: GradedPlay;
  /** How my move was. */
  readonly verdict: string;
  /** The mistakes that this is one of, to go back and forward between. */
  readonly pages?: Pages | undefined;
  /** Whether it follows my turn. The two players then show around the board. */
  readonly isInTurn?: boolean;
  /** Leads on. */
  readonly next?: { readonly name: string; readonly onPress: () => void } | undefined;
}

/**
 * Explains a move on the board it was made on. It opens with my move and what was wrong with it, and one button
 * changes to the best move and back. Each has arrows for the whole turn and one sentence, with no numbers to study.
 * The buttons are where Undo and Confirm were.
 */
export function PlayComparison({ graded, verdict, pages, isInTurn = false, next }: PlayComparisonProps) {
  const isBest = graded.loss === 0;
  // After a restart, the game would go on without showing this again.
  useRestartHold(true);
  const [view, setView] = useState<'played' | 'best'>('played');
  const remark = useMemo(() => explain(graded), [graded])[view];
  const { board, side, dice } = Position.fromData(graded.position);
  const steps = alignPlays(board, side, { played: graded.played.steps, best: graded.best.steps })[view];
  // One arrow for each die. With a double that could be too many, so there it's one for each checker.
  const moves = dice.isDouble ? checkerMoves(steps) : steps;
  const result = Play.from(board, side, graded[view].steps).result;
  const isMine = view === 'played';
  return (
    <StillScene
      status={isMine ? verdict : 'The best move'}
      note={<p>{remark.sentence}</p>}
      controls={
        <div className="bottom-line">
          <div className="actions">
            {!isBest && (
              <button
                type="button"
                onClick={() => {
                  setView(isMine ? 'best' : 'played');
                }}
              >
                {isMine ? 'Best move' : 'Your move'}
              </button>
            )}
            {pages && <Pager {...pages} />}
            {next && (
              <button type="button" className="primary" onClick={next.onPress}>
                {next.name}
              </button>
            )}
          </div>
        </div>
      }
    >
      <Player name="Computer" board={result} side={ENGINE_SIDE} isHidden={!isInTurn} />
      <div className={`stage shows-${isMine && !isBest ? 'played' : 'best'}`}>
        <BoardView
          board={result}
          label={isMine ? 'Your move' : 'The best move'}
          roll={{ dice, isMine: true }}
          cameBack={moves.filter(({ from }) => from === BAR).length}
        >
          <MoveArrows result={result} moves={moves} />
          <Marks board={result} marks={remark.marks} tone={remark.tone} />
        </BoardView>
      </div>
      <Player name="You" board={result} side={MY_SIDE} isHidden={!isInTurn} />
    </StillScene>
  );
}

/** Back, which one this is, and forward, as one control. An arrow that leads nowhere is dimmed and keeps its place. */
function Pager({ index, count, onChange }: Pages) {
  const chevron = (name: string, to: number, path: string) => (
    <button
      type="button"
      className="primary"
      aria-label={name}
      disabled={to < 0 || to >= count}
      onClick={() => {
        onChange(to);
      }}
    >
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
  return (
    <div className="pager">
      {chevron('Previous mistake', index - 1, 'M15 5l-7 7 7 7')}
      <span>
        <span aria-hidden="true">
          {index + 1}/{count}
        </span>
        <span className="visually-hidden">
          Mistake {index + 1} of {count}
        </span>
      </span>
      {chevron('Next mistake', index + 1, 'M9 5l7 7-7 7')}
    </div>
  );
}
