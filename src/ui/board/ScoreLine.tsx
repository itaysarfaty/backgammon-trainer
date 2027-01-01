import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { type Board, OFF } from '../../domain/board';
import type { Side } from '../../domain/side';

/** Pip counts and checkers borne off for both sides. */
export function ScoreLine({ board }: { board: Board }) {
  return (
    <dl className="score-line">
      <Score name="You" board={board} side={MY_SIDE} />
      <Score name="Engine" board={board} side={ENGINE_SIDE} />
    </dl>
  );
}

function Score({ name, board, side }: { name: string; board: Board; side: Side }) {
  return (
    <div>
      <dt>
        <span className={`swatch ${side}`} aria-hidden="true" /> {name}
      </dt>
      <dd>
        {board.pipCount(side)} pips, {board.count(side, OFF)} off
      </dd>
    </div>
  );
}
