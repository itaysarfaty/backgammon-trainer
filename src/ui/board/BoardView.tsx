import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { BAR, type Board, opposite, type Step } from '../../domain/board';
import type { Side } from '../../domain/side';
import {
  barSpot,
  CHECKER_RADIUS,
  checkerY,
  COLUMN,
  HALF_HEIGHT,
  HEIGHT,
  LABEL_HEIGHT,
  MAX_STACK,
  type Spot,
  spotOf,
  WIDTH,
} from './geometry';
import { MoveArrows } from './MoveArrows';

interface BoardViewProps {
  readonly board: Board;
  readonly label: string;
  readonly sources?: readonly number[];
  readonly destinations?: readonly number[];
  readonly selected?: number | null;
  /** Points to mark as just played. */
  readonly marked?: readonly number[];
  /** My steps to draw as arrows. */
  readonly arrows?: readonly Step[];
  readonly onTap?: (point: number) => void;
}

const POINTS = Array.from({ length: 24 }, (_, index) => index + 1);
const NONE: readonly number[] = [];

/** Draws a board from my side. Points are in my numbering. */
export function BoardView(props: BoardViewProps) {
  const { board, label, arrows, selected = null, onTap } = props;
  const { sources = NONE, destinations = NONE, marked = NONE } = props;
  return (
    <svg className="board" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={label}>
      <rect className="board-surface" width={WIDTH} height={HEIGHT} rx={4} />
      <rect className="board-bar" x={6 * COLUMN} width={COLUMN} height={HEIGHT} />
      {[...POINTS, BAR].map((point) => (
        <PointView
          key={point}
          board={board}
          point={point}
          isSource={sources.includes(point)}
          isDestination={destinations.includes(point)}
          isSelected={selected === point}
          isMarked={marked.includes(point)}
          onTap={onTap}
        />
      ))}
      <CheckerStack side={ENGINE_SIDE} count={board.count(ENGINE_SIDE, BAR)} spot={barSpot(false)} />
      {arrows && <MoveArrows board={board} steps={arrows} />}
    </svg>
  );
}

interface PointViewProps {
  readonly board: Board;
  readonly point: number;
  readonly isSource: boolean;
  readonly isDestination: boolean;
  readonly isSelected: boolean;
  readonly isMarked: boolean;
  readonly onTap: ((point: number) => void) | undefined;
}

function PointView({ board, point, isSource, isDestination, isSelected, isMarked, onTap }: PointViewProps) {
  const isBar = point === BAR;
  const spot = isBar ? barSpot(true) : spotOf(point);
  const mine = board.count(MY_SIDE, point);
  const theirs = isBar ? 0 : board.count(ENGINE_SIDE, opposite(point));
  const isUsable = Boolean(onTap) && (isSource || isDestination);
  const states = [
    'point',
    isSource && 'is-source',
    isDestination && 'is-destination',
    isSelected && 'is-selected',
    isMarked && 'is-marked',
  ];
  return (
    <g
      className={states.filter(Boolean).join(' ')}
      role={isUsable ? 'button' : 'img'}
      tabIndex={isUsable ? 0 : undefined}
      aria-label={describePoint(point, mine, theirs, isSource, isDestination)}
      aria-pressed={isUsable ? isSelected : undefined}
      onClick={() => onTap?.(point)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onTap?.(point);
      }}
    >
      {!isBar && <path className={point % 2 ? 'triangle odd' : 'triangle even'} d={trianglePath(spot)} />}
      <rect
        className="point-area"
        x={spot.x - COLUMN / 2}
        y={spot.isTop ? 0 : HEIGHT / 2}
        width={COLUMN}
        height={HEIGHT / 2}
      />
      {!isBar && (
        <text className="point-number" x={spot.x} y={spot.isTop ? 12 : HEIGHT - 4}>
          {point}
        </text>
      )}
      <CheckerStack side={MY_SIDE} count={mine} spot={spot} />
      <CheckerStack side={ENGINE_SIDE} count={theirs} spot={spot} />
      {isDestination && (
        <circle
          className="destination-dot"
          cx={spot.x}
          cy={checkerY(spot.isTop, mine + (theirs === 1 ? 0 : theirs))}
          r={8}
        />
      )}
    </g>
  );
}

function CheckerStack({ side, count, spot }: { side: Side; count: number; spot: Spot }) {
  const shown = Math.min(count, MAX_STACK);
  return (
    <>
      {Array.from({ length: shown }, (_, index) => (
        <circle
          key={index}
          className={`checker ${side}`}
          cx={spot.x}
          cy={checkerY(spot.isTop, index)}
          r={CHECKER_RADIUS - 1}
        />
      ))}
      {count > MAX_STACK && (
        <text className={`checker-count ${side}`} x={spot.x} y={checkerY(spot.isTop, MAX_STACK - 1) + 5}>
          {count}
        </text>
      )}
    </>
  );
}

function trianglePath({ x, isTop }: Spot): string {
  const base = isTop ? LABEL_HEIGHT : HEIGHT - LABEL_HEIGHT;
  const tip = isTop ? base + HALF_HEIGHT - 16 : base - HALF_HEIGHT + 16;
  return `M ${x - COLUMN / 2 + 1} ${base} L ${x + COLUMN / 2 - 1} ${base} L ${x} ${tip} Z`;
}

function describePoint(
  point: number,
  mine: number,
  theirs: number,
  isSource: boolean,
  isDestination: boolean,
): string {
  const name = point === BAR ? 'Bar' : `Point ${point}`;
  const content = mine > 0 ? `${mine} of yours` : theirs > 0 ? `${theirs} of the engine's` : 'empty';
  const state = isDestination ? ', legal destination' : isSource ? ', can move' : '';
  return `${name}, ${content}${state}`;
}

