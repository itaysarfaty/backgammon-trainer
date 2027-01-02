import type { ReactNode } from 'react';
import { Buttons, type ButtonsProps } from '../Buttons';

export interface Status {
  /** What just happened, in one line. */
  readonly status?: string | undefined;
  /** Waits a moment before it shows, so that something short doesn't flash. */
  readonly isBrief?: boolean;
}

export interface Words extends Status {
  /** What explains it, in smaller words. */
  readonly note?: ReactNode;
  /** What the board and the dice already show, for who can't see them. */
  readonly spoken?: string | undefined;
}

interface StillSceneProps extends Words {
  /** The board, with what belongs right above it. */
  readonly children: ReactNode;
  readonly buttons: ButtonsProps;
  /** A small action at the end of the status line. */
  readonly statusAction?: ReactNode;
}

/**
 * A board that never moves, whatever the words and buttons around it say: each of them has a place of a fixed
 * height, which stays when it's empty. So going from one of these scenes to the next leaves the board where it is.
 * Everything that changes is between the board and the buttons, where I look and tap.
 */
export function StillScene({ status, isBrief = false, children, note, spoken, buttons, statusAction }: StillSceneProps) {
  return (
    <div className="scene still">
      {children}
      <div className="caption" aria-live="polite">
        <div className="status-line">
          {status && <p className={`status${isBrief ? ' is-brief' : ''}`}>{status}</p>}
          {statusAction}
        </div>
        {note && <div className="note">{note}</div>}
        {spoken && <p className="visually-hidden">{spoken}</p>}
      </div>
      <div className="bottom-line">
        <div className="actions">
          <Buttons {...buttons} />
        </div>
      </div>
    </div>
  );
}
