import { OFF } from '../../domain/board';
import type { Play } from '../../domain/play';
import type { Position } from '../../domain/position';
import { useTurn } from '../hooks/use-turn';
import { BoardView } from './BoardView';
import { DiceView } from './DiceView';
import { ScoreLine } from './ScoreLine';

interface TurnInputProps {
  /** Give the component a key from the position, so that each turn starts fresh. */
  readonly position: Position;
  readonly marked?: readonly number[];
  readonly onConfirm: (play: Play) => void;
}

/** The board and controls for choosing a play. It gives no hints. */
export function TurnInput({ position, marked = [], onConfirm }: TurnInputProps) {
  const { turn, sources, selected, destinations, tap, moveTo, undo } = useTurn(position);
  const hasMoved = turn.steps.length > 0;
  return (
    <div className="turn-input">
      <ScoreLine board={turn.board} />
      <BoardView
        board={turn.board}
        label="Your move"
        sources={sources}
        destinations={destinations}
        selected={selected}
        marked={hasMoved ? [] : marked}
        onTap={tap}
      />
      <div className="dice-row">
        <DiceView dice={position.dice} remaining={turn.remainingDice} />
        <span role="status">{promptFor(turn.isComplete, selected !== null)}</span>
      </div>
      <div className="button-row">
        <button type="button" onClick={undo} disabled={!hasMoved}>
          Undo
        </button>
        <button
          type="button"
          onClick={() => {
            moveTo(OFF);
          }}
          disabled={!destinations.includes(OFF)}
        >
          Bear off
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            onConfirm(turn.toPlay());
          }}
          disabled={!turn.isComplete}
        >
          Confirm
        </button>
      </div>
    </div>
  );
}

function promptFor(isComplete: boolean, hasSelection: boolean): string {
  if (isComplete) return 'Confirm or undo.';
  return hasSelection ? 'Tap where it goes.' : 'Tap a checker to move.';
}
