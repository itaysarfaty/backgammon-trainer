import { type Board, OFF } from '../../domain/board';

/** Pip counts and checkers borne off for both sides. */
export function ScoreLine({ board }: { board: Board }) {
  return (
    <dl className="score-line">
      <div>
        <dt>
          <span className="swatch white" aria-hidden="true" /> You
        </dt>
        <dd>
          {board.pipCount('white')} pips, {board.count('white', OFF)} off
        </dd>
      </div>
      <div>
        <dt>
          <span className="swatch black" aria-hidden="true" /> Engine
        </dt>
        <dd>
          {board.pipCount('black')} pips, {board.count('black', OFF)} off
        </dd>
      </div>
    </dl>
  );
}
