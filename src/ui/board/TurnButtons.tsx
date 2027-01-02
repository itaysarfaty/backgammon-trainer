import type { ReactNode } from 'react';

interface TurnButtonsProps {
  /** Left out while there is nothing to undo. */
  readonly onUndo?: (() => void) | undefined;
  /** Left out until the turn is complete. */
  readonly onConfirm?: (() => void) | undefined;
  /** Takes the place of Confirm for a moment. */
  readonly instead?: ReactNode;
}

/** The buttons of a turn. They keep their place through the whole game, and are dimmed while they do nothing. */
export function TurnButtons({ onUndo, onConfirm, instead }: TurnButtonsProps) {
  return (
    <>
      <button type="button" disabled={!onUndo} onClick={onUndo}>
        Undo
      </button>
      {instead ?? (
        <button type="button" className="primary" disabled={!onConfirm} onClick={onConfirm}>
          Confirm
        </button>
      )}
    </>
  );
}
