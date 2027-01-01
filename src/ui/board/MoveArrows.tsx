import { useId } from 'react';
import { MY_SIDE } from '../../application/players';
import { BAR, type Board, OFF, type Step } from '../../domain/board';
import { barSpot, checkerY, HEIGHT, spotOf, WIDTH } from './geometry';

/** Draws each step as an arrow from the checker that moves to where it lands. */
export function MoveArrows({ board, steps }: { board: Board; steps: readonly Step[] }) {
  const markerId = useId();
  const arrows = traceSteps(board, steps);
  return (
    <g className="arrows" aria-hidden="true">
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path className="arrow-head" d="M 0 0 L 10 5 L 0 10 z" />
        </marker>
      </defs>
      {arrows.map(({ start, end }, index) => (
        <g key={index}>
          <line className="arrow-outline" x1={start.x} y1={start.y} x2={end.x} y2={end.y} />
          <line
            className="arrow"
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            markerEnd={`url(#${markerId})`}
          />
        </g>
      ))}
    </g>
  );
}

function traceSteps(board: Board, steps: readonly Step[]) {
  let current = board;
  return steps.map((step) => {
    const start = checkerPlace(step.from, current.count(MY_SIDE, step.from) - 1);
    current = current.step(MY_SIDE, step);
    return { start, end: checkerPlace(step.to, current.count(MY_SIDE, step.to) - 1) };
  });
}

function checkerPlace(point: number, index: number): { x: number; y: number } {
  if (point === OFF) return { x: WIDTH - 6, y: HEIGHT / 2 + 12 };
  const spot = point === BAR ? barSpot(true) : spotOf(point);
  return { x: spot.x, y: checkerY(spot.isTop, Math.max(0, index)) };
}
