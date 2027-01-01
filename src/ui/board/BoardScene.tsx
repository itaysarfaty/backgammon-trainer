import type { ReactNode } from 'react';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { type Board, OFF } from '../../domain/board';
import type { Side } from '../../domain/side';
import { Headline } from '../Headline';
import { BoardView, type BoardViewProps } from './BoardView';

interface BoardSceneProps extends Omit<BoardViewProps, 'label'> {
  readonly title: string;
  readonly note?: ReactNode;
  /** The buttons below the board. */
  readonly actions?: ReactNode;
}

/** One moment of a game: what is going on, the board between its two players, and what I can do. */
export function BoardScene({ title, note, actions, ...view }: BoardSceneProps) {
  return (
    <>
      <Headline title={title} note={note} />
      <Player name="Computer" board={view.board} side={ENGINE_SIDE} />
      <BoardView {...view} label="Board" />
      <Player name="You" board={view.board} side={MY_SIDE} />
      <div className="actions">{actions}</div>
    </>
  );
}

function Player({ name, board, side }: { name: string; board: Board; side: Side }) {
  const off = board.count(side, OFF);
  return (
    <p className="player">
      <span className={`swatch ${side}`} aria-hidden="true" />
      <strong>{name}</strong>
      {off > 0 && <span>{off} of 15 off</span>}
      <span className="pips">{board.pipCount(side)} pips to go</span>
    </p>
  );
}
