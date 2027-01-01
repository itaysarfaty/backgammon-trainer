import { type PointerEvent, type SVGProps, useRef, useState } from 'react';
import { MY_SIDE } from '../../application/players';
import type { Board } from '../../domain/board';
import { type BoardLayout, WIDTH } from './geometry';

interface Place {
  readonly x: number;
  readonly y: number;
}

/** What I do with a checker. Points are in my numbering. */
export interface BoardInput {
  readonly onTap: (point: number) => void;
  readonly onPick: (point: number) => void;
  readonly onDrop: (point: number) => void;
}

/** How far a finger may slip, in pixels, and still tap. */
const SLIP = 8;

/** Lets a checker be dragged as well as tapped. Returns where the dragged checker is now, if there is one. */
export function useDrag(board: Board, input: BoardInput | undefined, layout: BoardLayout) {
  const start = useRef<{ readonly point: number; readonly x: number; readonly y: number } | null>(null);
  const wasDragged = useRef(false);
  const [held, setHeld] = useState<Place | null>(null);

  const stop = () => {
    start.current = null;
    setHeld(null);
  };

  const handlers: SVGProps<SVGSVGElement> = input
    ? {
        onPointerDown: (event) => {
          wasDragged.current = false;
          const point = layout.pointAt(placeOf(event, layout));
          if (!event.isPrimary || event.button !== 0 || point === null || board.count(MY_SIDE, point) === 0) return;
          start.current = { point, x: event.clientX, y: event.clientY };
        },
        onPointerMove: (event) => {
          const from = start.current;
          if (!from) return;
          if (!wasDragged.current) {
            if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < SLIP) return;
            wasDragged.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            input.onPick(from.point);
          }
          setHeld(placeOf(event, layout));
        },
        onPointerUp: (event) => {
          const target = wasDragged.current ? layout.pointAt(placeOf(event, layout)) : null;
          const from = start.current?.point;
          stop();
          if (target !== null && target !== from) input.onDrop(target);
        },
        onPointerCancel: stop,
        // The browser may also report a drag as a click.
        onClickCapture: (event) => {
          if (wasDragged.current) event.stopPropagation();
          wasDragged.current = false;
        },
      }
    : {};
  return { held, handlers };
}

/** The pointer's place in the board's own units. */
function placeOf(event: PointerEvent<SVGSVGElement>, { middle }: BoardLayout): Place {
  const matrix = event.currentTarget.getScreenCTM();
  if (!matrix) return { x: WIDTH / 2, y: middle };
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return { x, y };
}
