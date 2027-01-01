import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { BAR, type Board, OFF, opposite, type Step } from '../../domain/board';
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
  /** Checkers borne off leave the board, so nothing is drawn where they end. */
  readonly landsOnBoard: boolean;
}

const RADIUS = CHECKER_RADIUS - 1.5;
const HEAD_LENGTH = 13;
const HEAD_HALF_WIDTH = 8;

/**
 * Draws my play on the board it starts from: one straight arrow for each checker,
 * from the place it leaves to the place where it ends up.
 */
export function MoveArrows({ board, steps }: { board: Board; steps: readonly Step[] }) {
  const arrows = layOut(useBoardLayout(), board, checkerMoves(steps));
  return (
    <g className="arrows" aria-hidden="true">
      {arrows.map(({ start, end, landsOnBoard }, index) => (
        <g key={index}>
          <circle className="arrow-from" cx={start.x} cy={start.y} r={RADIUS} />
          {landsOnBoard && <circle className="arrow-to" cx={end.x} cy={end.y} r={RADIUS} />}
        </g>
      ))}
      {/* Drawn after every circle, so that no arrow is covered. */}
      {arrows.map(({ start, end, landsOnBoard }, index) => (
        <StraightArrow key={index} start={start} end={end} endGap={landsOnBoard ? RADIUS + 1 : 0} />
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
function layOut(layout: BoardLayout, board: Board, moves: readonly Step[]): Arrow[] {
  const taken = (point: number, before: number, key: 'from' | 'to') =>
    moves.slice(0, before).filter((move) => move[key] === point).length;
  const arrows = moves.map(({ from, to }, index) => ({
    from,
    to,
    start: placeOn(layout, from, board.count(MY_SIDE, from) - 1 - taken(from, index, 'from')),
    end: placeOn(layout, to, occupants(board, to) + taken(to, index, 'to')),
  }));
  return arrows.map((arrow) => {
    const alike = arrows.filter(({ from, to }) => from === arrow.from && to === arrow.to);
    const starts = alike.map(({ start }) => start).sort((a, b) => a.y - b.y);
    const ends = alike.map(({ end }) => end).sort((a, b) => a.y - b.y);
    return {
      start: arrow.start,
      end: ends[starts.indexOf(arrow.start)] ?? arrow.end,
      landsOnBoard: arrow.to !== OFF,
    };
  });
}

/** Checkers already on a point. A lone one of the computer's stays in view when I hit it. */
function occupants(board: Board, point: number): number {
  return point === OFF ? 0 : board.count(MY_SIDE, point) + board.count(ENGINE_SIDE, opposite(point));
}

function placeOn(layout: BoardLayout, point: number, index: number): Place {
  // Off the board is past the right edge, in the gap between the two halves.
  if (point === OFF) return { x: WIDTH - 4, y: layout.middle - 12 + index * 2 * HEAD_HALF_WIDTH };
  const spot = point === BAR ? barSpot(true) : spotOf(point);
  return { x: spot.x, y: layout.checkerY(spot.isTop, Math.max(0, index)) };
}
