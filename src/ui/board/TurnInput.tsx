import type { ReactNode } from 'react';
import { BAR, OFF } from '../../domain/board';
import type { Play } from '../../domain/play';
import type { Position } from '../../domain/position';
import { useTurn } from '../hooks/use-turn';
import { BoardScene } from './BoardScene';
import { NO_TRAIL, type Trail } from './trail';

interface TurnInputProps {
  /** Give the component a key from the position, so that each turn starts fresh. */
  readonly position: Position;
  /** The headline before the first tap. */
  readonly title: string;
  readonly note: ReactNode;
  readonly trail?: Trail | undefined;
  readonly onConfirm: (play: Play) => void;
}

/** The board and controls for choosing a play. It gives no hints, and shows only buttons that work now. */
export function TurnInput({ position, title, note, trail = NO_TRAIL, onConfirm }: TurnInputProps) {
  const { turn, sources, selected, destinations, tap, moveTo, undo } = useTurn(position);
  const hasMoved = turn.steps.length > 0;
  const canBearOff = destinations.includes(OFF);

  const prompt = () => {
    if (turn.isComplete) return 'Happy with this move?';
    if (canBearOff && destinations.length === 1) return 'Bear this checker off';
    if (selected === BAR) return 'You were hit. Tap where to enter';
    if (selected !== null) return 'Tap where it goes';
    return hasMoved ? 'Tap your next checker' : title;
  };

  return (
    <BoardScene
      title={prompt()}
      note={note}
      board={turn.board}
      roll={{ dice: position.dice, isMine: true, remaining: turn.remainingDice }}
      choices={{ sources, selected, destinations, onTap: tap }}
      trail={hasMoved ? NO_TRAIL : trail}
      actions={
        <>
          {hasMoved && (
            <button type="button" onClick={undo}>
              Undo
            </button>
          )}
          {canBearOff && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                moveTo(OFF);
              }}
            >
              Bear off
            </button>
          )}
          {turn.isComplete && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                onConfirm(turn.toPlay());
              }}
            >
              Confirm
            </button>
          )}
        </>
      }
    />
  );
}
