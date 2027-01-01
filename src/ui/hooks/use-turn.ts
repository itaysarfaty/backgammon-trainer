import { useState } from 'react';
import type { CheckerMove } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import type { Position } from '../../domain/position';
import { TurnBuilder } from '../../domain/turn-builder';
import { resolveTap } from '../board/geometry';

/** Tap state for building one turn: pick a checker, then where it goes. */
export function useTurn(position: Position) {
  const [turn, setTurn] = useState(() => TurnBuilder.start(position));
  const [selected, setSelected] = useState<number | null>(null);
  /** Whether the last tap was on a checker of mine that can't move. */
  const [isBlocked, setIsBlocked] = useState(false);

  /** My last move, until I touch the board again. */
  const [move, setMove] = useState<CheckerMove | undefined>();

  const { sources } = turn;
  /** Where the chosen checker can go, each with the dice that it takes. */
  const destinations = new Map(
    selected === null ? [] : turn.destinationsFrom(selected).map((to) => [to, turn.diceTo(selected, to)] as const),
  );
  const resolveDestination = (point: number) => resolveTap(point, [...destinations.keys()]);

  const show = (next: TurnBuilder, nextSelected: number | null = null, blocked = false) => {
    setTurn(next);
    setSelected(nextSelected);
    setIsBlocked(blocked);
    setMove(undefined);
  };

  const moveTo = (destination: number) => {
    if (selected === null) return;
    const next = turn.move(selected, destination);
    show(next);
    setMove({
      side: position.side,
      steps: next.steps.slice(turn.steps.length),
      before: turn.board,
      after: next.board,
    });
  };

  const pick = (point: number) => {
    if (sources.includes(point)) show(turn, point);
    else if (!turn.isComplete) show(turn, null, true);
  };

  const tap = (point: number) => {
    const destination = resolveDestination(point);
    // A checker of mine that can move comes before a place beside it.
    if (destination !== null && (destination === point || !sources.includes(point))) {
      moveTo(destination);
      return;
    }
    const isMine = turn.board.count(MY_SIDE, point) > 0;
    const source = isMine ? point : resolveTap(point, sources);
    if (source === null) return;
    if (source === selected) show(turn);
    else pick(source);
  };

  /** Lets go of a dragged checker. It stays picked if it can't go there. */
  const drop = (point: number) => {
    const destination = resolveDestination(point);
    if (destination !== null) moveTo(destination);
  };

  const undo = () => {
    show(turn.undo());
  };

  return { turn, sources, selected, destinations, isBlocked, move, tap, pick, drop, moveTo, undo };
}
