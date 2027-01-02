import type { ReactNode } from 'react';
import { MY_SIDE } from '../../application/players';
import { BoardView, type BoardViewProps } from './BoardView';
import { ComputerLine, Player } from './Player';
import { StillScene } from './StillScene';

interface BoardSceneProps extends Omit<BoardViewProps, 'label'> {
  readonly title: string;
  readonly note?: ReactNode;
  /** Something that is usually over at once, so the words wait a moment before they show. */
  readonly isBrief?: boolean;
  /** The buttons below the board. */
  readonly actions?: ReactNode;
}

/** One moment of a game: what is going on, the board between its two players, and what I can do. */
export function BoardScene({ title, note, isBrief = false, actions, ...view }: BoardSceneProps) {
  return (
    <StillScene
      title={title}
      isBrief={isBrief}
      caption={<p>{note}</p>}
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
