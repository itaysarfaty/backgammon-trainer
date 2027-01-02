import { useEffect, useState } from 'react';
import type { CheckerMove } from '../../application/game-session';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { config } from '../../config';
import { BAR } from '../../domain/board';
import type { Position } from '../../domain/position';
import { TurnBuilder } from '../../domain/turn-builder';
import type { Place } from '../board/geometry';

/** A checker of mine that is sliding on the board. */
export interface Slide {
  readonly move: CheckerMove;
  /** Where I let go of it, if I dragged it. */
  readonly origin?: Place | undefined;
}

/** Why my last touch changed nothing. */
export interface Refusal {
  /** The checker can't move, the chosen one can't go there, or the dice are used up. */
  readonly reason: 'checker' | 'place' | 'finished';
  /** The checker that shakes, if any. */
  readonly point: number | null;
  /** Tells two refusals in a row apart. */
  readonly id: number;
}

/** Builds one turn: pick a checker, then where it goes. */
export function useTurn(position: Position) {
  const [turn, setTurn] = useState(() => TurnBuilder.start(position));
  const [selected, setSelected] = useState<number | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [slide, setSlide] = useState<Slide | undefined>();

  // Once it has arrived, the checker is drawn as part of its stack.
  useEffect(() => {
    if (!slide) return;
    const { before, after } = slide.move;
    const hasHit = after.count(ENGINE_SIDE, BAR) > before.count(ENGINE_SIDE, BAR);
    const timer = setTimeout(() => {
      setSlide(undefined);
    }, config.play.mySlideMs * (hasHit ? 2 : 1) + 50);
    return () => {
      clearTimeout(timer);
    };
  }, [slide]);

  const { sources } = turn;
  /** Where the chosen checker can go, each with the dice that it takes. */
  const destinations = new Map(
    selected === null ? [] : turn.destinationsFrom(selected).map((to) => [to, turn.diceTo(selected, to)] as const),
  );

  const show = (next: TurnBuilder, nextSelected: number | null = null, nextSlide?: Slide) => {
    setTurn(next);
    setSelected(nextSelected);
    setSlide(nextSlide);
    setRefusal(null);
  };

  const refuse = (reason: Refusal['reason'], point: number | null) => {
    setRefusal((last) => ({ reason, point, id: (last?.id ?? 0) + 1 }));
  };

  const moveTo = (destination: number, origin?: Place) => {
    if (selected === null) return;
    const next = turn.move(selected, destination);
    const steps = next.steps.slice(turn.steps.length);
    show(next, null, { move: { side: position.side, steps, before: turn.board, after: next.board }, origin });
  };

  const pick = (point: number) => {
    if (sources.includes(point)) {
      show(turn, point);
    } else {
      show(turn);
      refuse(turn.isComplete ? 'finished' : 'checker', point);
    }
  };

  const tap = (point: number) => {
    if (destinations.has(point)) moveTo(point);
    else if (point === selected) show(turn);
    else if (turn.board.count(MY_SIDE, point) > 0) pick(point);
    else if (selected !== null) refuse('place', selected);
  };

  /** Lets go of a dragged checker. If it can't go there it slides back, and stays picked. */
  const drop = (destination: number | null, origin: Place, wasMeant: boolean) => {
    if (selected === null) return;
    if (destination !== null) {
      moveTo(destination, origin);
      return;
    }
    const { board } = turn;
    const steps = [{ from: selected, to: selected }];
    show(turn, selected, { move: { side: position.side, steps, before: board, after: board }, origin });
    if (wasMeant) refuse('place', null);
  };

  /** Takes back the last move, and slides its checker to where it was. */
  const undo = () => {
    const previous = turn.undo();
    const undone = turn.steps.slice(previous.steps.length);
    const [first, last] = [undone[0], undone.at(-1)];
    if (!first || !last) return;
    const steps = [{ from: last.to, to: first.from }];
    show(previous, null, { move: { side: position.side, steps, before: turn.board, after: previous.board } });
  };

  return { turn, sources, selected, destinations, refusal, slide, tap, pick, drop, moveTo, undo };
}
