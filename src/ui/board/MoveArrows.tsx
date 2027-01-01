import { useId } from 'react';
import { MY_SIDE } from '../../application/players';
import { BAR, type Board, OFF, type Step } from '../../domain/board';
import { barSpot, checkerY, HEIGHT, spotOf, WIDTH } from './geometry';

/** Draws each of my steps as an arrow from the checker that moves to where it lands. */
export function MoveArrows({ board, steps }: { board: Board; steps: readonly Step[] }) {
  return <Arrows paths={traceSteps(board, steps)} />;
}

/** The way my checkers travel: along the top, around the left, and home at the bottom right. */
export function TravelArrow() {
  const top = HEIGHT / 2 - 12;
  const bottom = HEIGHT / 2 + 12;
  return <Arrows paths={[`M ${WIDTH - 20} ${top} H 32 A 12 12 0 0 0 32 ${bottom} H ${WIDTH - 24}`]} />;
}

function Arrows({ paths }: { paths: readonly string[] }) {
  const markerId = useId();
  return (
    <g className="arrows" aria-hidden="true">
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
          <path className="arrow-head" d="M 0 0 L 10 5 L 0 10 z" />
        </marker>
      </defs>
      {paths.map((path, index) => (
        <g key={index}>
          <path className="arrow-outline" d={path} />
          <path className="arrow" d={path} markerEnd={`url(#${markerId})`} />
        </g>
      ))}
    </g>
  );
}

function traceSteps(board: Board, steps: readonly Step[]): string[] {
  let current = board;
  return steps.map((step) => {
    const start = checkerPlace(step.from, current.count(MY_SIDE, step.from) - 1);
    current = current.step(MY_SIDE, step);
    const end = checkerPlace(step.to, current.count(MY_SIDE, step.to) - 1);
    return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  });
}

function checkerPlace(point: number, index: number): { x: number; y: number } {
  if (point === OFF) return { x: WIDTH - 6, y: HEIGHT / 2 + 12 };
  const spot = point === BAR ? barSpot(true) : spotOf(point);
  return { x: spot.x, y: checkerY(spot.isTop, Math.max(0, index)) };
}
