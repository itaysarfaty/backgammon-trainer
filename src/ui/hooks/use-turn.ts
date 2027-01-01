import { useState } from 'react';
import type { Position } from '../../domain/position';
import { TurnBuilder } from '../../domain/turn-builder';
import { resolveTap } from '../board/geometry';

/** Tap state for building one turn: pick a checker, then where it goes. */
export function useTurn(position: Position) {
  const [turn, setTurn] = useState(() => TurnBuilder.start(position));
  const [picked, setPicked] = useState<number | null>(null);

  const { sources } = turn;
  const onlySource = sources.length === 1 ? sources[0] : undefined;
  const selected = picked ?? onlySource ?? null;
  const destinations = selected === null ? [] : turn.destinationsFrom(selected);

  const moveTo = (destination: number) => {
    if (selected === null) return;
    setTurn(turn.move(selected, destination));
    setPicked(null);
  };

  const tap = (point: number) => {
    const target = resolveTap(point, [...destinations, ...sources]);
    if (target === null) return;
    if (destinations.includes(target)) moveTo(target);
    else setPicked(target === picked ? null : target);
  };

  const undo = () => {
    setTurn(turn.undo());
    setPicked(null);
  };

  return { turn, sources, selected, destinations, tap, moveTo, undo };
}
