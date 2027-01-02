import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { type Board, OFF } from '../../domain/board';
import type { Side } from '../../domain/side';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

interface PlayerProps {
  readonly name: string;
  readonly board: Board;
  readonly side: Side;
  readonly isLoading?: boolean;
  /** Only keeps its place, so that the board is where it is on the other screens. */
  readonly isHidden?: boolean;
}

export function Player({ name, board, side, isLoading = false, isHidden = false }: PlayerProps) {
  const off = board.count(side, OFF);
  return (
    <p className={`player${isHidden ? ' is-hidden' : ''}`}>
      <span className={`swatch ${side}`} aria-hidden="true" />
      <strong>{name}</strong>
      {off > 0 && <span>{off} of 15 off</span>}
      <span className="steps-left" role={isLoading ? 'status' : undefined}>
        {isLoading ? (
          'Loading…'
        ) : (
          <>
            {board.pipCount(side)} steps<span className="to-go"> to go</span>
          </>
        )}
      </span>
    </p>
  );
}

/** The computer's line, right above the board. */
export function ComputerLine({ board }: { board: Board }) {
  const { lifecycle } = useServices();
  const { engine } = useStore(lifecycle.status);
  return <Player name="Computer" board={board} side={ENGINE_SIDE} isLoading={engine === 'loading'} />;
}

/** My line, right below the board. It mirrors the computer's. */
export function MyLine({ board }: { board: Board }) {
  return <Player name="You" board={board} side={MY_SIDE} />;
}
