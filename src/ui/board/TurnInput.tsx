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
  /** What just happened, or what I'm looking at. */
  readonly status: string;
  readonly note?: ReactNode;
  /** Follows the note until I move a checker, because it may leave this screen. */
  readonly noteAction?: ReactNode;
  /** The same roll once more, after a hint. */
  readonly isSecondTry?: boolean;
  /** Keeps the move of my first try, when that is possible. */
  readonly onKeep?: () => void;
  readonly onConfirm: (play: Play) => void;
}

/**
 * The board and controls for choosing a play. It gives no hints, and its buttons are dimmed until they work. What the
 * board and the dice already say, such as that it's my turn, is left to screen readers.
 */
export function TurnInput({ position, status, note, noteAction, isSecondTry = false, onKeep, onConfirm }: TurnInputProps) {
  const { turn, sources, selected, destinations, refusal, slide, tap, pick, drop, moveTo, undo } = useTurn(position);
  const { preferences } = useServices();
  const { markMovable } = useStore(preferences.current);
  const hasMoved = turn.steps.length > 0;
  // The moves of an unfinished turn aren't saved, and a restart would interrupt a second try.
  useRestartHold(hasMoved || isSecondTry);
  const diceToBearOff = destinations.get(OFF);

  const isOnBar = turn.board.count(MY_SIDE, BAR) > 0;
  const refused = () => {
    if (!refusal) return undefined;
    if (refusal.reason === 'finished') return 'No moves left. Undo or confirm';
    if (refusal.reason === 'place') return 'It can’t go there';
    return isOnBar ? 'Your captured checker goes first' : 'That checker can’t move';
  };
  const prompt = () => {
    if (turn.isComplete) return 'Happy with this move?';
    if (diceToBearOff && destinations.size === 1) return 'This checker can leave the board';
    if (selected === BAR) return 'Tap where it gets in';
    if (selected !== null) return 'Tap where it goes';
    if (isOnBar) return 'Bring back your captured checker';
    if (!hasMoved) return 'Your turn. Tap a checker';
    return position.dice.isDouble ? `Next checker, ${count(turn.remainingDice.length, 'move')} left` : 'Tap your next checker';
  };
  const words = refused();

  const action = !hasMoved && noteAction;
  const confirm = () => {
    onConfirm(turn.toPlay());
  };
  const takeOff = () => {
    moveTo(OFF);
  };
  const main = diceToBearOff
    ? { name: `Take it off${diceToBearOff.length > 1 ? ` (${nameDice(diceToBearOff)})` : ''}`, onPress: takeOff }
    : { name: 'Confirm', onPress: turn.isComplete ? confirm : undefined };
  // It waits until an undone checker is back, so that a quick second tap on Undo doesn't keep my first move.
  const back =
    onKeep && !hasMoved && !slide
      ? { name: 'Keep mine', onPress: onKeep }
      : { name: 'Undo', onPress: hasMoved ? undo : undefined };

  return (
    <BoardScene
      status={words ?? status}
      note={
        note && action ? (
          <>
            {note} {action}
          </>
        ) : (
          note ?? action
        )
      }
      spoken={words ? undefined : prompt()}
      board={turn.board}
      roll={{ dice: position.dice, isMine: true, remaining: turn.remainingDice, isThrown: !isSecondTry }}
      choices={{ sources, selected, destinations, refusal, onTap: tap, onPick: pick, onDrop: drop, markSources: markMovable }}
      {...(slide && { move: slide.move, moveOrigin: slide.origin })}
      buttons={{ back, main }}
    />
  );
}
