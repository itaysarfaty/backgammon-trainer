import { CHECKER_RADIUS, spotOf } from './geometry';
import { useBoardLayout } from './layout-context';

/** Marks my lone checkers on these points, which the computer can capture. */
export function ExposedCheckers({ points }: { points: readonly number[] }) {
  const layout = useBoardLayout();
  return (
    <g aria-hidden="true">
      {points.map((point) => {
        const spot = spotOf(point);
        return <circle key={point} className="exposed" cx={spot.x} cy={layout.checkerY(spot, 0)} r={CHECKER_RADIUS - 2.25} />;
      })}
    </g>
  );
}
