import type { ReactNode } from 'react';
import type { CheckerMove } from '../../application/game-session';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { BAR, type Board, OFF, opposite } from '../../domain/board';
import type { Side } from '../../domain/side';
import { nameDice } from '../format';
import type { Refusal } from '../hooks/use-turn';
import { SlidingCheckers } from './SlidingCheckers';
import { DiceOnBoard, type Roll } from './Dice';
import {
  barSpot,
  type BoardLayout,
  CHECKER_RADIUS,
  COLUMN,
  LABEL_HEIGHT,
  type Place,
  type Spot,
  spotOf,
  WIDTH,
} from './geometry';
import { LayoutContext, useBoardLayout, useFillingLayout } from './layout-context';
import { NO_TRAIL, type Trail } from './trail';
import { type BoardInput, useTouch } from './use-touch';

/** What can be tapped. Points are in my numbering. */
export interface BoardChoices extends BoardInput {
  /** Why my last touch changed nothing. */
  readonly refusal: Refusal | null;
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
  /** The checker that is moving now; the board is the one after its move. */
  readonly move?: CheckerMove;
  /** Where that checker starts, if I dragged it there. */
  readonly moveOrigin?: Place | undefined;
  /** How many of my captured checkers are drawn on top as having just come back in. */
  readonly cameBack?: number;
  /** Drawn on top, such as arrows. */
  readonly children?: ReactNode;
}

const OFFERED_DOT = 3.5;
/** Leaves room for its thick edge, which would be cut off beside the board. */
const CHOSEN_RADIUS = CHECKER_RADIUS - 2.25;

const POINTS = Array.from({ length: 24 }, (_, index) => index + 1);

/** Draws a board from my side, as large as the space it is in. */
export function BoardView({ board, label, roll, choices, trail = NO_TRAIL, move, moveOrigin, cameBack = 0, children }: BoardViewProps) {
  const { layout, ref } = useFillingLayout();
  const { held, target, handlers } = useTouch(board, choices, layout);
  const arriving = move && arrivalsOf(move);
  const theirsOnBar = board.count(ENGINE_SIDE, BAR) - (arriving?.theirsHit ?? 0);
  const mineOnBar = board.count(MY_SIDE, BAR) - (arriving?.mineHit ?? 0);
  return (
    <LayoutContext value={layout}>
      <div className="board-space" ref={ref}>
        <svg
          className={['board', choices && 'is-playable', held && 'is-dragging'].filter(Boolean).join(' ')}
          viewBox={`0 0 ${WIDTH} ${layout.height}`} role="group" aria-label={label} {...handlers}>
          <rect className="board-surface" width={WIDTH} height={layout.height} />
          <rect className="ridge" x={6 * COLUMN + 1} y={LABEL_HEIGHT} width={COLUMN - 2} height={layout.height - 2 * LABEL_HEIGHT} />
          {[...POINTS, BAR].map((point) => (
            <PointView key={point} board={board} point={point} choices={choices} trail={trail} arriving={arriving} isHeld={held !== null} isAimed={target === point} />
          ))}
          <g className="on-bar">
            <CheckerStack side={ENGINE_SIDE} count={theirsOnBar} spot={barSpot(false)} ringed={0} />
            {theirsOnBar + mineOnBar > 0 && <CapturedLabel below={mineOnBar + cameBack} />}
          </g>
          {roll && <DiceOnBoard {...roll} />}
          {move && <SlidingCheckers move={move} origin={moveOrigin} />}
          {children}
          {held && <circle className="checker white is-held" cx={held.x} cy={held.y} r={CHECKER_RADIUS + 2} />}
        </svg>
      </div>
    </LayoutContext>
  );
}

/** Says why checkers wait on the ridge. It is written along the ridge, above them. */
function CapturedLabel({ below }: { below: number }) {
  const layout = useBoardLayout();
  const spot = barSpot(true);
  const top = below > 0 ? layout.checkerY(spot, below - 1) - CHECKER_RADIUS : layout.middle;
  return (
    <text className="captured-label" transform={`translate(${spot.x + 4} ${top - 8}) rotate(-90)`}>
      captured
    </text>
  );
}

interface Arrivals {
  readonly side: Side;
  /** Where the checker lands, in my numbering. */
  readonly point: number;
  /** Checkers on their way to the bar. */
  readonly mineHit: number;
  readonly theirsHit: number;
}

function arrivalsOf({ side, steps, before, after }: CheckerMove): Arrivals {
  const to = steps.at(-1)?.to ?? OFF;
  const hitsOn = (hitSide: Side) =>
    hitSide === side ? 0 : Math.max(0, after.count(hitSide, BAR) - before.count(hitSide, BAR));
  return {
    side,
    point: side === MY_SIDE ? to : opposite(to),
    mineHit: hitsOn(MY_SIDE),
    theirsHit: hitsOn(ENGINE_SIDE),
  };
}

interface PointViewProps {
  readonly board: Board;
  readonly point: number;
  readonly choices: BoardChoices | undefined;
  readonly trail: Trail;
  /** Checkers that are still on their way, so not drawn here yet. */
  readonly arriving: Arrivals | undefined;
  /** Whether the selected checker is being dragged, so that it isn't drawn here. */
  readonly isHeld: boolean;
  /** Whether letting go now would move the selected checker here. */
  readonly isAimed: boolean;
}

function PointView({ board, point, choices, trail, arriving, isHeld, isAimed }: PointViewProps) {
  const layout = useBoardLayout();
  const isBar = point === BAR;
  const spot = isBar ? barSpot(true) : spotOf(point);
  const mine = board.count(MY_SIDE, point);
  const theirs = isBar ? 0 : board.count(ENGINE_SIDE, opposite(point));
  const isArriving = (side: Side) => Number(arriving?.point === point && arriving.side === side);

  const isSelected = choices?.selected === point;
  const isSource = choices?.sources.includes(point) ?? false;
  const diceToHere = choices?.destinations.get(point);
  const isDestination = diceToHere !== undefined;
  // All my checkers can be tapped, so that neither the pointer nor the keyboard gives away which ones can move.
  const isButton = choices !== undefined && (mine > 0 || isDestination);
  const mineShown =
    mine - isArriving(MY_SIDE) - (isBar ? (arriving?.mineHit ?? 0) : 0) - Number(isSelected && isHeld);
  const theirsShown = theirs - isArriving(ENGINE_SIDE);
  const isOffered = isSource && choices?.selected === null && choices.markSources;
  const wasHit = isBar && trail.hits > 0;
  const landed = trail.landed.filter((each) => each === point).length;
  const hasLeft = !isBar && trail.left.includes(point) && theirs < layout.maxStack;
  return (
    <g
      className={['point', isOffered && 'is-offered', isDestination && 'is-destination', isAimed && 'is-aimed', diceToHere && diceToHere.length > 1 && 'takes-several', isDestination && theirs > 0 && 'would-capture', wasHit && 'was-hit']
        .filter(Boolean)
        .join(' ')}
      role={isButton ? 'button' : 'img'}
      tabIndex={isButton ? 0 : undefined}
      aria-label={describePoint(point, mine, theirs, isSource, diceToHere)}
      aria-pressed={isButton ? isSelected : undefined}
      onClick={() => choices?.onTap(point)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        choices?.onTap(point);
      }}
    >
      {!isBar && <path className={point % 2 ? 'triangle odd' : 'triangle even'} d={trianglePath(layout, spot)} />}
      <rect
        className="point-area"
        x={spot.x - COLUMN / 2}
        y={spot.isTop ? 0 : layout.middle}
        width={COLUMN}
        height={isBar ? layout.height : layout.middle}
      />
      {!isBar && (
        <text className="point-number" x={spot.x} y={spot.isTop ? 12 : layout.height - 4}>
          {point}
        </text>
      )}
      <CheckerStack
        side={MY_SIDE}
        count={mineShown}
        spot={spot}
        ringed={wasHit && !isOffered && !isSelected ? trail.hits : 0}
        dot={isOffered ? OFFERED_DOT : 0}
        isChosen={isSelected && !isHeld && isArriving(MY_SIDE) === 0}
        refusal={choices?.refusal?.point === point ? choices.refusal.id : 0}
      />
      <CheckerStack side={ENGINE_SIDE} count={theirsShown} spot={spot} ringed={landed} />
      {hasLeft && <circle className="left-behind" {...checkerCircle(layout, spot, theirs)} />}
    </g>
  );
}

interface CheckerStackProps {
  readonly side: Side;
  readonly count: number;
  readonly spot: Spot;
  /** How many checkers, from the top of the stack, stand out. */
  readonly ringed: number;
  /** The size of a dot on the top checker, if any. */
  readonly dot?: number;
  /** Whether the top checker is the one I chose. */
  readonly isChosen?: boolean;
  /** Set while the top checker shakes because it can't do what I asked. A new number shakes it again. */
  readonly refusal?: number;
}

function CheckerStack({ side, count, spot, ringed, dot = 0, isChosen = false, refusal = 0 }: CheckerStackProps) {
  const layout = useBoardLayout();
  const maxShown = layout.maxShown(spot);
  const shown = Math.min(count, maxShown);
  return (
    <>
      {Array.from({ length: shown }, (_, index) => (
        <circle
          key={index === shown - 1 ? `top ${refusal}` : index}
          className={`checker ${side}${index >= shown - ringed ? ' is-ringed' : ''}${refusal && index === shown - 1 ? ' is-refused' : ''}`}
          {...checkerCircle(layout, spot, index)}
        />
      ))}
      {isChosen && shown > 0 && <circle key={`chosen ${refusal}`} className={`checker ${side} is-chosen${refusal ? ' is-refused' : ''}`} {...checkerCircle(layout, spot, shown - 1)} r={CHOSEN_RADIUS} />}
      {dot > 0 && shown > 0 && <circle className="pick" {...checkerCircle(layout, spot, shown - 1)} r={dot} />}
      {count > maxShown && (
        <text className={`checker-count ${side}`} x={spot.x} y={layout.checkerY(spot, maxShown - 1) + 5}>
          {count}
        </text>
      )}
    </>
  );
}

function checkerCircle(layout: BoardLayout, spot: Spot, index: number) {
  return { cx: spot.x, cy: layout.checkerY(spot, index), r: CHECKER_RADIUS - 1.5 };
}

function trianglePath({ height, middle }: BoardLayout, { x, isTop }: Spot): string {
  const base = isTop ? LABEL_HEIGHT : height - LABEL_HEIGHT;
  const tip = isTop ? middle - 24 : middle + 24;
  return `M ${x - COLUMN / 2 + 1} ${base} L ${x + COLUMN / 2 - 1} ${base} L ${x} ${tip} Z`;
}

function describePoint(
  point: number,
  mine: number,
  theirs: number,
  isSource: boolean,
  diceToHere: readonly number[] | undefined,
): string {
  const name = point === BAR ? 'Captured checkers' : `Point ${point}`;
  const content = mine > 0 ? `${mine} of yours` : theirs > 0 ? `${theirs} of the computer's` : 'empty';
  const state = diceToHere ? `, legal destination with ${nameDice(diceToHere)}` : isSource ? ', can move' : '';
  return `${name}, ${content}${state}`;
}
