import type { ReactNode } from 'react';
import { MY_SIDE } from '../../application/players';
import { BAR, OFF } from '../../domain/board';
import type { Play } from '../../domain/play';
import type { Position } from '../../domain/position';
import { count } from '../format';
import { useRestartHold } from '../hooks/use-restart-hold';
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
  /** Whether the title says something that even a checker on the bar must not hide. */
  readonly isTitleVital?: boolean;
  readonly note: ReactNode;
  readonly trail?: Trail | undefined;
  /** Keeps an update from restarting the app here, because what this screen says isn't saved. */
  readonly keepsOpen?: boolean;
  readonly onConfirm: (play: Play) => void;
}

/** The board and controls for choosing a play. It gives no hints, and shows only buttons that work now. */
export function TurnInput({ position, title, isTitleVital = false, note, trail = NO_TRAIL, keepsOpen = false, onConfirm }: TurnInputProps) {
  const { turn, sources, selected, destinations, isBlocked, move, tap, pick, drop, moveTo, undo } = useTurn(position);
  const { preferences } = useServices();
  const { markMovable } = useStore(preferences.current);
  const hasMoved = turn.steps.length > 0;
  // The moves of an unfinished turn aren't saved.
  useRestartHold(hasMoved || keepsOpen);
  const canBearOff = destinations.includes(OFF);

  const prompt = () => {
    if (turn.isComplete) return 'Happy with this move?';
    if (canBearOff && destinations.length === 1) return 'This checker can leave the board';
    if (selected === BAR) return 'Tap where it gets in';
    if (selected !== null) return 'Tap where it goes';
    const isOnBar = turn.board.count(MY_SIDE, BAR) > 0;
    if (isBlocked) return isOnBar ? 'Bring back your hit checker first' : 'That checker can’t move';
    if (isOnBar && (hasMoved || !isTitleVital)) return 'Tap your checker that was hit';
    if (!hasMoved) return title;
    return position.dice.isDouble ? `Next checker, ${count(turn.remainingDice.length, 'move')} left` : 'Tap your next checker';
  };

  return (
    <BoardScene
      title={prompt()}
      note={note}
      board={turn.board}
      roll={{ dice: position.dice, isMine: true, remaining: turn.remainingDice, isThrown: true }}
      choices={{ sources, selected, destinations, onTap: tap, onPick: pick, onDrop: drop, markSources: markMovable }}
      {...(move && { move })}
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
              Take it off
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
