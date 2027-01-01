import type { ReactNode } from 'react';
import { MY_SIDE } from '../../application/players';
import { BAR, OFF } from '../../domain/board';
import type { Play } from '../../domain/play';
import type { Position } from '../../domain/position';
import { useStore } from '../hooks/use-store';
import { useTurn } from '../hooks/use-turn';
import { useServices } from '../services';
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
  const { turn, sources, selected, destinations, isBlocked, tap, moveTo, undo } = useTurn(position);
  const { preferences } = useServices();
  const { markMovable } = useStore(preferences.current);
  const hasMoved = turn.steps.length > 0;
  const canBearOff = destinations.includes(OFF);

  const prompt = () => {
    if (turn.isComplete) return 'Happy with this move?';
    if (canBearOff && destinations.length === 1) return 'Bear this checker off';
    if (selected === BAR) return 'Tap where to enter';
    if (selected !== null) return 'Tap where it goes';
    const isOnBar = turn.board.count(MY_SIDE, BAR) > 0;
    if (isBlocked) return isOnBar ? 'Enter from the bar first' : 'That checker can’t move';
    if (isOnBar) return 'Tap your checker on the bar';
    if (!hasMoved) return title;
    return position.dice.isDouble ? `Next checker, ${turn.remainingDice.length} moves left` : 'Tap your next checker';
  };

  return (
    <BoardScene
      title={prompt()}
      note={note}
      board={turn.board}
      roll={{ dice: position.dice, isMine: true, remaining: turn.remainingDice, isThrown: true }}
      choices={{ sources, selected, destinations, onTap: tap, markSources: markMovable }}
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
