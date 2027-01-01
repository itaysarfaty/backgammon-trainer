import type { Mark } from '../../application/explanation';
import { MY_SIDE } from '../../application/players';
import { type Board, opposite } from '../../domain/board';
import { CHECKER_RADIUS, spotOf } from './geometry';
import { useBoardLayout } from './layout-context';

interface MarksProps {
  readonly board: Board;
  readonly marks: readonly Mark[];
  readonly tone: 'good' | 'bad';
}

/** Colors the checkers on the board that a sentence is about. */
export function Marks({ board, marks, tone }: MarksProps) {
  const layout = useBoardLayout();
  return (
    <g aria-hidden="true">
      {marks.flatMap(({ side, point, count }) => {
        const spot = spotOf(side === MY_SIDE ? point : opposite(point));
        const top = Math.min(board.count(side, point), layout.maxShown(spot));
        return Array.from({ length: Math.min(count, top) }, (_, index) => (
          <circle
            key={`${side}${point} ${index}`}
            className={`mark ${tone}${side === MY_SIDE ? '' : ' theirs'}`}
            cx={spot.x}
            cy={layout.checkerY(spot, top - 1 - index)}
            r={CHECKER_RADIUS - 2.25}
          />
        ));
      })}
    </g>
  );
}
