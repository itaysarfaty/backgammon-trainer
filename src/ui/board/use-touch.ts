import { type PointerEvent, type SVGProps, useRef, useState } from 'react';
import { MY_SIDE } from '../../application/players';
import { type Board, OFF } from '../../domain/board';
import { type BoardLayout, COLUMN, type Place, WIDTH } from './geometry';

/** What I can do on the board, and what it does. Points are in my numbering. */
export interface BoardInput {
  readonly sources: readonly number[];
  readonly selected: number | null;
  /** Where the selected checker can go, each with the dice that it takes. */
  readonly destinations: ReadonlyMap<number, readonly number[]>;
  readonly onTap: (point: number) => void;
  readonly onPick: (point: number) => void;
  /** Lets go of the dragged checker here, on a destination or on none. */
  readonly onDrop: (destination: number | null, at: Place, wasMeant: boolean) => void;
}

/** What is under my finger. */
interface Aim {
  readonly kind: 'destination' | 'checker' | 'other';
  readonly point: number | null;
}

interface Gesture {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly aim: Aim;
  /** The checker that follows the finger once it moves far enough. */
  readonly grabbed: number | null;
  /** Whether touching the checker already picked it, so that letting go does nothing more. */
  readonly hasPicked: boolean;
  isDragging: boolean;
}

/** How far a finger may move, in pixels, before a checker follows it. */
const SLIP = 10;
/** Up to here it may still have been a tap that slid. On a destination, a checker of mine lies still until then. */
const LONG_SLIP = 24;
/** A second tap this soon after the first is a habit, and doesn't put the checker down again. */
const DOUBLE_TAP_MS = 300;
/** A click this soon after a touch is the browser's report of the same touch. */
const CLICK_DELAY_MS = 600;
/** How far above a finger the dragged checker floats, so that it can be seen. */
const LIFT = 34;

/**
 * Lets checkers be tapped and dragged. It reads touches itself instead of waiting for clicks, because an iPhone
 * leaves out the click of a tap when the next tap follows quickly. Clicks still come from a screen reader.
 */
export function useTouch(board: Board, input: BoardInput | undefined, layout: BoardLayout) {
  const gesture = useRef<Gesture | null>(null);
  const pickedAt = useRef(-Infinity);
  const endedAt = useRef(-Infinity);
  /** Where the dragged checker is now. */
  const [held, setHeld] = useState<Place | null>(null);
  /** The destination that letting go would choose. */
  const [target, setTarget] = useState<number | null>(null);

  const stop = () => {
    gesture.current = null;
    setHeld(null);
    setTarget(null);
  };

  if (!input) return { held: null, target: null, handlers: {} };
  const { sources, selected, destinations } = input;

  const destinationAt = (place: Place) => layout.nearest(place, [...destinations.keys()]);

  const aimAt = (place: Place): Aim => {
    const exact = layout.pointAt(place);
    const destination = destinationAt(place);
    // A checker of mine that can move comes before a place beside it.
    if (destination !== null && (destination === exact || exact === null || !sources.includes(exact))) {
      return { kind: 'destination', point: destination };
    }
    const checker = exact !== null && board.count(MY_SIDE, exact) > 0 ? exact : layout.nearest(place, sources);
    return checker === null ? { kind: 'other', point: exact } : { kind: 'checker', point: checker };
  };

  /** A dragged checker can also leave the board over its edge. */
  const dropAt = (place: Place) => {
    const isOutside = place.y > layout.height || place.x > WIDTH;
    return isOutside && destinations.has(OFF) ? OFF : destinationAt(place);
  };

  const handlers: SVGProps<SVGSVGElement> = {
    onPointerDown: (event) => {
      if (event.button !== 0 || gesture.current?.isDragging) return;
      // Keeps the touch with the board when the checker under it is drawn elsewhere.
      event.currentTarget.setPointerCapture(event.pointerId);
      const place = placeOf(event, layout);
      const aim = aimAt(place);
      const checker = aim.kind === 'checker' ? aim.point : layout.pointAt(place);
      const grabbed = checker !== null && sources.includes(checker) ? checker : null;
      const hasPicked = aim.kind === 'checker' && grabbed !== null && grabbed !== selected;
      gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, aim, grabbed, hasPicked, isDragging: false };
      if (hasPicked) {
        pickedAt.current = event.timeStamp;
        input.onPick(grabbed);
      }
      setTarget(aim.kind === 'destination' ? aim.point : null);
    },
    onPointerMove: (event) => {
      const current = gesture.current;
      if (current?.id !== event.pointerId) return;
      const place = placeOf(event, layout);
      const moved = distance(current, event);
      if (!current.isDragging) {
        if (current.grabbed === null) {
          if (current.aim.kind !== 'checker' && moved >= SLIP) setTarget(destinationAt(place));
          return;
        }
        if (moved < (current.aim.kind === 'destination' ? LONG_SLIP : SLIP)) return;
        current.isDragging = true;
        if (selected !== current.grabbed) input.onPick(current.grabbed);
      }
      setHeld(lifted(place, event));
      setTarget(moved < LONG_SLIP || selected !== current.grabbed ? null : dropAt(place));
    },
    onPointerUp: (event) => {
      const current = gesture.current;
      if (current?.id !== event.pointerId) return;
      stop();
      endedAt.current = event.timeStamp;
      const place = placeOf(event, layout);
      const moved = distance(current, event);
      if (current.isDragging) {
        const destination = moved < LONG_SLIP ? null : dropAt(place);
        input.onDrop(destination, lifted(place, event), moved >= LONG_SLIP && layout.pointAt(place) !== current.grabbed);
        return;
      }
      if (current.hasPicked) return;
      const { point } = moved < SLIP || current.aim.kind === 'checker' ? current.aim : aimAt(place);
      if (point === null) return;
      if (point === selected && event.timeStamp - pickedAt.current < DOUBLE_TAP_MS) return;
      input.onTap(point);
    },
    onPointerCancel: (event) => {
      const current = gesture.current;
      if (current?.id !== event.pointerId) return;
      stop();
      if (current.isDragging) input.onDrop(null, lifted(placeOf(event, layout), event), false);
    },
    onClickCapture: (event) => {
      if (event.timeStamp - endedAt.current < CLICK_DELAY_MS) event.stopPropagation();
    },
  };
  return { held, target, handlers };
}

function distance(from: { readonly x: number; readonly y: number }, { clientX, clientY }: PointerEvent): number {
  return Math.hypot(clientX - from.x, clientY - from.y);
}

/** A finger hides what is under it, and a mouse doesn't. */
function lifted({ x, y }: Place, { pointerType }: PointerEvent): Place {
  return { x: Math.min(WIDTH - COLUMN / 2, Math.max(COLUMN / 2, x)), y: pointerType === 'mouse' ? y : y - LIFT };
}

/** The pointer's place in the board's own units. */
function placeOf(event: PointerEvent<SVGSVGElement>, { middle }: BoardLayout): Place {
  const matrix = event.currentTarget.getScreenCTM();
  if (!matrix) return { x: WIDTH / 2, y: middle };
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return { x, y };
}
