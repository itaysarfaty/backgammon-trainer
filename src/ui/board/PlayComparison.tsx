import { useMemo, useState } from 'react';
import { explain } from '../../application/explanation';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { alignPlays } from '../../application/play-routes';
import type { GradedPlay } from '../../application/records';
import { BAR } from '../../domain/board';
import { checkerMoves, Play } from '../../domain/play';
import { Position } from '../../domain/position';
import type { Action, Pages } from '../Buttons';
import { useRestartHold } from '../hooks/use-restart-hold';
import { BoardView } from './BoardView';
import { Marks } from './Marks';
import { MoveArrows } from './MoveArrows';
import { Player } from './Player';
import { StillScene } from './StillScene';

interface PlayComparisonProps {
  readonly graded: GradedPlay;
  /** How my move was. */
  readonly verdict: string;
  /** The mistakes that this is one of, to go back and forward between. */
  readonly pages?: Pages | undefined;
  /** Whether it follows my turn. The two players then show around the board. */
  readonly isInTurn?: boolean;
  readonly back?: Action;
  /** Leads on. */
  readonly next?: Action;
  /** Plays the game from this moment again. */
  readonly onPlayOn?: () => void;
}

/**
 * Explains a move on the board it was made on. It opens with my move and what was wrong with it, and the main button
 * changes to the best move and back. Each has arrows for the whole turn and one sentence, with no numbers to study.
 * The buttons are where Undo and Confirm were.
 */
export function PlayComparison({ graded, verdict, pages, isInTurn = false, back, next, onPlayOn }: PlayComparisonProps) {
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
  const change = {
    name: isMine ? 'Best move' : 'Your move',
    onPress: () => {
      setView(isMine ? 'best' : 'played');
    },
  };
  return (
    <StillScene
      status={isMine ? verdict : 'The best move'}
      statusAction={
        onPlayOn && (
          <button type="button" className="in-text" onClick={onPlayOn}>
            Play from here
          </button>
        )
      }
      note={<p>{remark.sentence}</p>}
      buttons={isBest && next ? { main: next } : { back, main: change, next, pages }}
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
