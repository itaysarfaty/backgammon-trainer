import { MY_SIDE } from '../../application/players';
import { BAR, type Board, OFF, type Step } from '../../domain/board';
import { checkerMoves } from '../../domain/play';
import { barSpot, type BoardLayout, CHECKER_RADIUS, COLUMN, spotOf, WIDTH } from './geometry';
import { useBoardLayout } from './layout-context';

interface Place {
  readonly x: number;
  readonly y: number;
}

interface Arrow {
  readonly start: Place;
  readonly end: Place;
  readonly isOff: boolean;
}

const RADIUS = CHECKER_RADIUS - 1.5;
const OFF_X = WIDTH - 4;
const HEAD_LENGTH = 13;
const HEAD_HALF_WIDTH = 8;

interface MoveArrowsProps {
  /** The board after my play. */
  readonly result: Board;
  /** The steps to draw. Others that led to this board are left out. */
  readonly steps: readonly Step[];
}

/**
 * Draws steps on the board they lead to: one straight arrow for each checker, from an empty outline where it
 * was to where it is now.
 */
export function MoveArrows({ result, steps }: MoveArrowsProps) {
  const arrows = layOut(useBoardLayout(), result, checkerMoves(steps));
  return (
    <g className="arrows" aria-hidden="true">
      {arrows.map(({ start, end, isOff }, index) => (
        <g key={index}>
          <circle className="arrow-from" cx={start.x} cy={start.y} r={RADIUS} />
          {!isOff && <circle className="arrow-to" cx={end.x} cy={end.y} r={RADIUS} />}
        </g>
      ))}
      {/* Drawn after every circle, so that no arrow is covered. */}
      {arrows.map(({ start, end, isOff }, index) => (
        <StraightArrow key={index} start={start} end={end} endGap={isOff ? 0 : RADIUS + 1} />
      ))}
    </g>
  );
}

function StraightArrow({ start, end, endGap }: { start: Place; end: Place; endGap: number }) {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const tip = length - endGap;
  const neck = tip - HEAD_LENGTH;
  const tail = Math.min(RADIUS, neck);
  const angle = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
  const shaft = `M ${tail} 0 H ${neck + 1}`;
  const head = `M ${tip} 0 L ${neck} ${HEAD_HALF_WIDTH} L ${neck} ${-HEAD_HALF_WIDTH} Z`;
  return (
    <g transform={`translate(${start.x} ${start.y}) rotate(${angle})`}>
      <path className="arrow-outline" d={`${shaft} ${head}`} />
      <path className="arrow-shaft" d={shaft} />
      <path className="arrow-head" d={head} />
    </g>
  );
}

/** The way my checkers travel: along the top, around the left, and home at the bottom right. */
export function TravelArrow() {
  const { middle } = useBoardLayout();
  const top = middle - 13;
  const bottom = middle + 13;
  const tip = WIDTH - 2.25 * COLUMN;
  return (
    <g className="arrows" aria-hidden="true">
      <path
        className="arrow-shaft"
        d={`M ${WIDTH - 16} ${top} H 29 A 13 13 0 0 0 29 ${bottom} H ${tip - HEAD_LENGTH + 1}`}
      />
      <path
        className="arrow-head"
        d={`M ${tip} ${bottom} l ${-HEAD_LENGTH} ${HEAD_HALF_WIDTH} v ${-2 * HEAD_HALF_WIDTH} Z`}
      />
      <text className="arrow-label" x={tip + 8} y={bottom + 5}>
        Home
      </text>
    </g>
  );
}

/** Gives each checker its own place, and lines up arrows that share both points. */
function layOut(layout: BoardLayout, result: Board, moves: readonly Step[]): Arrow[] {
  const arrows = moves.map((move, index) => {
    const { from, to } = move;
    const earlier = moves.slice(0, index);
    const alreadyThere = earlier.filter((each) => each.to === to).length;
    return {
      ...move,
      isOff: to === OFF,
      // Outlines lie on top of the checkers that are still there.
      start: placeOn(layout, from, result.count(MY_SIDE, from) + earlier.filter((each) => each.from === from).length),
      end: placeOn(layout, to, to === OFF ? alreadyThere : result.count(MY_SIDE, to) - 1 - alreadyThere),
    };
  });
  return arrows.map((arrow) => {
    const alike = arrows.filter(({ from, to }) => from === arrow.from && to === arrow.to);
    const starts = alike.map(({ start }) => start).sort((a, b) => a.y - b.y);
    const ends = alike.map(({ end }) => end).sort((a, b) => a.y - b.y);
    return { ...arrow, end: ends[starts.indexOf(arrow.start)] ?? arrow.end };
  });
}

function placeOn(layout: BoardLayout, point: number, index: number): Place {
  // Off the board is past the right edge, in the gap between the two halves.
  if (point === OFF) return { x: OFF_X, y: layout.middle - 12 + index * 2 * HEAD_HALF_WIDTH };
  const spot = point === BAR ? barSpot(true) : spotOf(point);
  return { x: spot.x, y: layout.checkerY(spot, Math.max(0, index)) };
}
