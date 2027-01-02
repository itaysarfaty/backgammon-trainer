import type { ReactNode } from 'react';
import { BoardView, type BoardViewProps } from './BoardView';
import { ComputerLine, MyLine } from './Player';
import { StillScene, type Words } from './StillScene';
import { TurnButtons } from './TurnButtons';

interface BoardSceneProps extends Omit<BoardViewProps, 'label'>, Omit<Words, 'count'> {
  /** The buttons below the board. Without any, those of a turn are there, dimmed. */
  readonly actions?: ReactNode;
}

/** One moment of a game: what is going on, the board between its two players, and what I can do. */
export function BoardScene({ status, note, spoken, isBrief = false, actions, ...view }: BoardSceneProps) {
  return (
    <StillScene
      status={status}
      isBrief={isBrief}
      note={note && <p>{note}</p>}
      spoken={spoken}
      controls={
        <div className="bottom-line">
          <div className="actions">{actions ?? <TurnButtons />}</div>
        </div>
      }
    >
      <ComputerLine board={view.board} />
      <BoardView {...view} label="Board" />
      <MyLine board={view.board} />
    </StillScene>
  );
}
