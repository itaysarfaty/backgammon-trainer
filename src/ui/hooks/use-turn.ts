import { useState } from 'react';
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

  const { sources } = turn;
  const destinations = selected === null ? [] : turn.destinationsFrom(selected);

  const show = (next: TurnBuilder, nextSelected: number | null = null, blocked = false) => {
    setTurn(next);
    setSelected(nextSelected);
    setIsBlocked(blocked);
  };

  const moveTo = (destination: number) => {
    if (selected !== null) show(turn.move(selected, destination));
  };

  const tap = (point: number) => {
    const destination = resolveTap(point, destinations);
    // A checker of mine that can move comes before a place beside it.
    if (destination !== null && (destination === point || !sources.includes(point))) {
      moveTo(destination);
      return;
    }
    const isMine = turn.board.count(MY_SIDE, point) > 0;
    const source = isMine ? point : resolveTap(point, sources);
    if (source === null) return;
    if (sources.includes(source)) show(turn, source === selected ? null : source);
    else if (!turn.isComplete) show(turn, null, true);
  };

  const undo = () => {
    show(turn.undo());
  };

  return { turn, sources, selected, destinations, isBlocked, tap, moveTo, undo };
}
