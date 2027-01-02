import type { ReactNode } from 'react';
import { MY_SIDE } from '../../application/players';
import { BoardView, type BoardViewProps } from './BoardView';
import { ComputerLine, Player } from './Player';
import { type Status, StillScene } from './StillScene';

interface BoardSceneProps extends Omit<BoardViewProps, 'label'>, Omit<Status, 'tone'> {
  readonly note?: ReactNode;
  /** The buttons below the board. */
  readonly actions?: ReactNode;
}

/** One moment of a game: what is going on, the board between its two players, and what I can do. */
export function BoardScene({ status, note, isBrief = false, actions, ...view }: BoardSceneProps) {
  return (
    <StillScene
      status={status}
      isBrief={isBrief}
      note={<p>{note}</p>}
      controls={
        // The buttons lie over my line, which comes back when there are none.
        <div className="bottom-line">
          <Player name="You" board={view.board} side={MY_SIDE} />
          <div className="actions">{actions}</div>
        </div>
      }
    >
      <ComputerLine board={view.board} />
      <BoardView {...view} label="Board" />
    </StillScene>
  );
}
