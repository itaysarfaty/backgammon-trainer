import type { ReactNode } from 'react';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { type Board, OFF } from '../../domain/board';
import type { Side } from '../../domain/side';
import { Headline } from '../Headline';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';
import { BoardView, type BoardViewProps } from './BoardView';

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
  const { lifecycle } = useServices();
  const { engine } = useStore(lifecycle.status);
  return (
    <div className="scene">
      <Headline title={title} note={note} isBrief={isBrief} />
      <Player name="Computer" board={view.board} side={ENGINE_SIDE} isLoading={engine === 'loading'} />
      <BoardView {...view} label="Board" />
      {/* The buttons lie over my line, which comes back when there are none. */}
      <div className="bottom-line">
        <Player name="You" board={view.board} side={MY_SIDE} />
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
