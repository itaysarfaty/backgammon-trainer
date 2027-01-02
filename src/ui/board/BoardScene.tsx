import type { ReactNode } from 'react';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { type Board, OFF } from '../../domain/board';
import type { Side } from '../../domain/side';
import { Headline } from '../Headline';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';
import { BoardView, type BoardViewProps } from './BoardView';
import { StillScene } from './StillScene';

interface BoardSceneProps extends Omit<BoardViewProps, 'label'> {
  readonly title: string;
  readonly note?: ReactNode;
  /** Something that is usually over at once, so the words wait a moment before they show. */
  readonly isBrief?: boolean;
  /** Keeps the board where a PlayComparison has it, with the note and the players below. */
  readonly isStill?: boolean;
  /** The buttons below the board. */
  readonly actions?: ReactNode;
}

/** One moment of a game: what is going on, the board between its two players, and what I can do. */
export function BoardScene({ title, note, isBrief = false, isStill = false, actions, ...view }: BoardSceneProps) {
  const { lifecycle } = useServices();
  const { engine } = useStore(lifecycle.status);
  const computer = <Player name="Computer" board={view.board} side={ENGINE_SIDE} isLoading={engine === 'loading'} />;
  const me = <Player name="You" board={view.board} side={MY_SIDE} />;
  if (isStill) {
    return (
      <StillScene
        title={title}
        isBrief={isBrief}
        caption={<p>{note}</p>}
        controls={
          <>
            {computer}
            {me}
          </>
        }
        actions={actions}
      >
        <BoardView {...view} label="Board" />
      </StillScene>
    );
  }
  return (
    <div className="scene">
      <Headline title={title} note={note} isBrief={isBrief} />
      {computer}
      <BoardView {...view} label="Board" />
      {/* The buttons lie over my line, which comes back when there are none. */}
      <div className="bottom-line">
        {me}
        <div className="actions">{actions}</div>
      </div>
    </div>
  );
}

interface PlayerProps {
  readonly name: string;
  readonly board: Board;
  readonly side: Side;
  readonly isLoading?: boolean;
}

function Player({ name, board, side, isLoading = false }: PlayerProps) {
  const off = board.count(side, OFF);
  return (
    <p className="player">
      <span className={`swatch ${side}`} aria-hidden="true" />
      <strong>{name}</strong>
      {off > 0 && <span>{off} of 15 taken off</span>}
      <span className="steps-left" role={isLoading ? 'status' : undefined}>
        {isLoading ? 'Loading…' : `${board.pipCount(side)} steps to go`}
      </span>
    </p>
  );
}
