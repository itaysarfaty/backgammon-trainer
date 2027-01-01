import { MY_SIDE } from '../../application/players';
import { BAR, type Board, OFF, type Step } from '../../domain/board';
import { barSpot, type BoardLayout, CHECKER_RADIUS, COLUMN, spotOf, WIDTH } from './geometry';
import { useBoardLayout } from './layout-context';

interface Place {
  readonly x: number;
  readonly y: number;
}

interface Arrow {
  start: Place;
  end: Place;
  /** Whether the checker stays there. It may move on, or leave the board. */
  readonly staysAtEnd: boolean;
}

const RADIUS = CHECKER_RADIUS - 1.5;
const OFF_X = WIDTH - 4;
const HEAD_LENGTH = 13;
const HEAD_HALF_WIDTH = 8;

interface MoveArrowsProps {
  /** The board after my play. */
  readonly result: Board;
  /** The moves that led to it, in order. Each gets an arrow. */
  readonly moves: readonly Step[];
}

/** Draws moves on the board they lead to: straight arrows from an empty outline to where each checker is now. */
export function MoveArrows({ result, moves }: MoveArrowsProps) {
  const arrows = layOut(useBoardLayout(), result, moves);
  return (
    <g className="arrows" aria-hidden="true">
      {arrows.map(({ start }, index) => (
        <circle key={index} className="arrow-from" cx={start.x} cy={start.y} r={RADIUS} />
      ))}
      {arrows.map(({ start, end }, index) => (
        <StraightArrow key={index} start={start} end={end} endGap={end.x === OFF_X ? 0 : RADIUS + 1} />
      ))}
      {/* On top, so that an arrow that passes a moved checker doesn't seem to take it along. */}
      {arrows.map(
        ({ end, staysAtEnd }, index) =>
          staysAtEnd && <circle key={index} className="arrow-to" cx={end.x} cy={end.y} r={RADIUS} />,
      )}
    </g>
  );
}

export function StraightArrow({ start, end, endGap }: { start: Place; end: Place; endGap: number }) {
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

/** Gives each checker its own place. */
function layOut(layout: BoardLayout, result: Board, moves: readonly Step[]): Arrow[] {
  const goesOn = ({ to }: Step, index: number) => moves.slice(index + 1).some(({ from }) => from === to);
  const arrows = moves.map((move, index) => {
    const { from, to } = move;
    const earlier = moves.slice(0, index);
    const alreadyThere = earlier.filter((each) => each.to === to).length;
    const staysAtEnd = to !== OFF && !goesOn(move, index);
    const onEnd = result.count(MY_SIDE, to);
    return {
      ...move,
      staysAtEnd,
      // Outlines lie on top of the checkers that are still there.
      start: placeOn(layout, from, result.count(MY_SIDE, from) + earlier.filter((each) => each.from === from).length),
      end: placeOn(layout, to, to === OFF ? alreadyThere : staysAtEnd ? onEnd - 1 - alreadyThere : onEnd),
    };
  });
  return uncross(arrows);
}

/** Checkers on one point are alike, so arrows that share a point trade places when that makes them shorter. */
function uncross(arrows: readonly (Arrow & Step)[]): Arrow[] {
  const untangled = arrows.map((arrow) => ({ ...arrow }));
  const length = (start: Place, end: Place) => Math.hypot(end.x - start.x, end.y - start.y);
  // A checker that moves twice has to go on from where it arrived.
  const isSecondMove = (index: number) => arrows.slice(0, index).some(({ to }) => to === arrows[index]?.from);
  for (const [index, one] of untangled.entries()) {
    for (const [offset, other] of untangled.slice(index + 1).entries()) {
      const isShorter =
        length(one.start, other.end) + length(other.start, one.end) <
        length(one.start, one.end) + length(other.start, other.end);
      if (!isShorter) continue;
      if (one.from === other.from && !isSecondMove(index) && !isSecondMove(index + 1 + offset)) {
        [one.start, other.start] = [other.start, one.start];
      } else if (one.to === other.to && one.staysAtEnd && other.staysAtEnd) {
        [one.end, other.end] = [other.end, one.end];
      }
    }
  }
  return untangled;
}

function placeOn(layout: BoardLayout, point: number, index: number): Place {
  // Off the board is past the right edge, in the gap between the two halves.
  if (point === OFF) return { x: OFF_X, y: layout.middle - 12 + index * 2 * HEAD_HALF_WIDTH };
  const spot = point === BAR ? barSpot(true) : spotOf(point);
  return { x: spot.x, y: layout.checkerY(spot, Math.max(0, index)) };
}
