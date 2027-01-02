import type { ReactNode } from 'react';
import { MY_SIDE } from '../../application/players';
import { BAR, OFF } from '../../domain/board';
import type { Play } from '../../domain/play';
import type { Position } from '../../domain/position';
import { count, nameDice } from '../format';
import { useRestartHold } from '../hooks/use-restart-hold';
import { useStore } from '../hooks/use-store';
import { useTurn } from '../hooks/use-turn';
import { useServices } from '../services';
import { BoardScene } from './BoardScene';

interface TurnInputProps {
  /** Give the component a key from the position, so that each turn starts fresh. */
  readonly position: Position;
  /** The headline before the first tap. */
  readonly title: string;
  /** Whether the title says something that even a checker on the bar must not hide. */
  readonly isTitleVital?: boolean;
  readonly note: ReactNode;
  /** Follows the note until I move a checker, because it may leave this screen. */
  readonly noteAction?: ReactNode;
  /** Keeps an update from restarting the app here, because what this screen says isn't saved. */
  readonly keepsOpen?: boolean;
  /** See BoardScene. */
  readonly isStill?: boolean;
  readonly onConfirm: (play: Play) => void;
}

/** The board and controls for choosing a play. It gives no hints, and shows only buttons that work now. */
export function TurnInput({ position, title, isTitleVital = false, note, noteAction, keepsOpen = false, isStill = false, onConfirm }: TurnInputProps) {
  const { turn, sources, selected, destinations, refusal, slide, tap, pick, drop, moveTo, undo } = useTurn(position);
  const { preferences } = useServices();
  const { markMovable } = useStore(preferences.current);
  const hasMoved = turn.steps.length > 0;
  // The moves of an unfinished turn aren't saved.
  useRestartHold(hasMoved || keepsOpen);
  const diceToBearOff = destinations.get(OFF);

  const prompt = () => {
    if (refusal?.reason === 'finished') return 'No moves left. Undo or confirm';
    if (turn.isComplete) return 'Happy with this move?';
    if (refusal?.reason === 'place') return 'It can’t go there';
    if (diceToBearOff && destinations.size === 1) return 'This checker can leave the board';
    if (selected === BAR) return 'Tap where it gets in';
    if (selected !== null) return 'Tap where it goes';
    const isOnBar = turn.board.count(MY_SIDE, BAR) > 0;
    if (refusal?.reason === 'checker') return isOnBar ? 'Your captured checker goes first' : 'That checker can’t move';
    if (isOnBar && (hasMoved || !isTitleVital)) return 'Bring back your captured checker';
    if (!hasMoved) return title;
    return position.dice.isDouble ? `Next checker, ${count(turn.remainingDice.length, 'move')} left` : 'Tap your next checker';
  };

  return (
    <BoardScene
      isStill={isStill}
      title={prompt()}
      note={
        <>
          {note} {!hasMoved && noteAction}
        </>
      }
      board={turn.board}
      roll={{ dice: position.dice, isMine: true, remaining: turn.remainingDice, isThrown: true }}
      choices={{ sources, selected, destinations, refusal, onTap: tap, onPick: pick, onDrop: drop, markSources: markMovable }}
      {...(slide && { move: slide.move, moveOrigin: slide.origin })}
      actions={
        <>
          {hasMoved && (
            <button type="button" onClick={undo}>
              Undo
            </button>
          )}
          {diceToBearOff && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                moveTo(OFF);
              }}
            >
              Take it off{diceToBearOff.length > 1 && ` (${nameDice(diceToBearOff)})`}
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
