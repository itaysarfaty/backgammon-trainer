import type { ReactNode } from 'react';
import { type CheckerMove, countHits } from '../../application/game-session';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { BAR, type Board, OFF, opposite } from '../../domain/board';
import type { Side } from '../../domain/side';
import { SlidingCheckers } from './SlidingCheckers';
import { DiceOnBoard, type Roll } from './Dice';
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
import { NO_TRAIL, type Trail } from './trail';

/** What can be tapped. Points are in my numbering. */
export interface BoardChoices {
  readonly sources: readonly number[];
  readonly selected: number | null;
  readonly destinations: readonly number[];
  readonly onTap: (point: number) => void;
  /** Marks the sources before one is selected. */
  readonly markSources: boolean;
}

export interface BoardViewProps {
  readonly board: Board;
  readonly label: string;
  readonly roll?: Roll | undefined;
  readonly choices?: BoardChoices;
  /** The computer's last move. */
  readonly trail?: Trail;
  /** The computer's checker that is moving now; the board is the one after its move. */
  readonly move?: CheckerMove;
  /** Drawn on top, such as arrows. */
  readonly children?: ReactNode;
}

const POINTS = Array.from({ length: 24 }, (_, index) => index + 1);

/** Draws a board from my side. */
export function BoardView({ board, label, roll, choices, trail = NO_TRAIL, move, children }: BoardViewProps) {
  return (
    <svg className="board" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={label}>
      <rect className="board-surface" width={WIDTH} height={HEIGHT} rx={8} />
      <rect className="board-bar" x={6 * COLUMN} width={COLUMN} height={HEIGHT} />
      {[...POINTS, BAR].map((point) => (
        <PointView key={point} board={board} point={point} choices={choices} trail={trail} arriving={move && arrivalsOf(move)} />
      ))}
      <CheckerStack side={ENGINE_SIDE} count={board.count(ENGINE_SIDE, BAR)} spot={barSpot(false)} ringed={0} />
      {roll && <DiceOnBoard {...roll} />}
      {move && <SlidingCheckers move={move} />}
      {children}
    </svg>
  );
}

interface Arrivals {
  /** Where the computer's checker lands, in my numbering. */
  readonly point: number;
  readonly hits: number;
}

function arrivalsOf({ steps, before, after }: CheckerMove): Arrivals {
  return { point: opposite(steps.at(-1)?.to ?? OFF), hits: countHits(before, after) };
}

interface PointViewProps {
  readonly board: Board;
  readonly point: number;
  readonly choices: BoardChoices | undefined;
  readonly trail: Trail;
  /** Checkers that are still on their way, so not drawn here yet. */
  readonly arriving: Arrivals | undefined;
}

function PointView({ board, point, choices, trail, arriving }: PointViewProps) {
  const isBar = point === BAR;
  const spot = isBar ? barSpot(true) : spotOf(point);
  const mine = board.count(MY_SIDE, point) - (isBar ? (arriving?.hits ?? 0) : 0);
  const theirs = isBar ? 0 : board.count(ENGINE_SIDE, opposite(point)) - Number(arriving?.point === point);

  const isSelected = choices?.selected === point;
  const isSource = choices?.sources.includes(point) ?? false;
  const isDestination = choices?.destinations.includes(point) ?? false;
  // All my checkers can be tapped, so that neither the pointer nor the keyboard gives away which ones can move.
  const isButton = choices !== undefined && (mine > 0 || isDestination);
  const isOffered = isSelected || (isSource && choices?.selected === null && choices.markSources);
  const wasHit = isBar && trail.hits > 0;
  const landed = trail.landed.filter((each) => each === point).length;
  const hasLeft = !isBar && trail.left.includes(point) && theirs < MAX_STACK;
  return (
    <g
      className={['point', isOffered && 'is-offered', isSelected && 'is-selected', isDestination && 'is-destination', wasHit && 'was-hit']
        .filter(Boolean)
        .join(' ')}
      role={isButton ? 'button' : 'img'}
      tabIndex={isButton ? 0 : undefined}
      aria-label={describePoint(point, mine, theirs, isSource, isDestination)}
      aria-pressed={isButton ? isSelected : undefined}
      onClick={() => choices?.onTap(point)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        choices?.onTap(point);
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
      <CheckerStack side={MY_SIDE} count={mine} spot={spot} ringed={isOffered ? 1 : wasHit ? trail.hits : 0} />
      <CheckerStack side={ENGINE_SIDE} count={theirs} spot={spot} ringed={landed} />
      {hasLeft && <circle className="left-behind" {...checkerCircle(spot, theirs)} />}
      {isDestination && <circle className="landing" {...checkerCircle(spot, mine + (theirs === 1 ? 0 : theirs))} />}
    </g>
  );
}

interface CheckerStackProps {
  readonly side: Side;
  readonly count: number;
  readonly spot: Spot;
  /** How many checkers, from the top of the stack, stand out. */
  readonly ringed: number;
}

function CheckerStack({ side, count, spot, ringed }: CheckerStackProps) {
  const shown = Math.min(count, MAX_STACK);
  return (
    <>
      {Array.from({ length: shown }, (_, index) => (
        <circle
          key={index}
          className={`checker ${side}${index >= shown - ringed ? ' is-ringed' : ''}`}
          {...checkerCircle(spot, index)}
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

function checkerCircle(spot: Spot, index: number) {
  return { cx: spot.x, cy: checkerY(spot.isTop, index), r: CHECKER_RADIUS - 1.5 };
}

function trianglePath({ x, isTop }: Spot): string {
  const base = isTop ? LABEL_HEIGHT : HEIGHT - LABEL_HEIGHT;
  const tip = isTop ? base + HALF_HEIGHT - 24 : base - HALF_HEIGHT + 24;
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
  const content = mine > 0 ? `${mine} of yours` : theirs > 0 ? `${theirs} of the computer's` : 'empty';
  const state = isDestination ? ', legal destination' : isSource ? ', can move' : '';
  return `${name}, ${content}${state}`;
}
