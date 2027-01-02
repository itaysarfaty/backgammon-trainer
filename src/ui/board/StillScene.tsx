import type { ReactNode } from 'react';

export interface Status {
  /** What is going on or what to do next, in one line. */
  readonly status?: string | undefined;
  /** Waits a moment before it shows, so that something short doesn't flash. */
  readonly isBrief?: boolean;
  readonly tone?: 'plain' | 'good' | 'bad';
}

interface StillSceneProps extends Status {
  /** The board, with what belongs right above it. */
  readonly children: ReactNode;
  /** More to read, under the status. */
  readonly note: ReactNode;
  /** What to press. */
  readonly controls: ReactNode;
}

/**
 * A board that never moves, whatever the words and buttons around it say: each of them has a place of a fixed
 * height, which stays when it's empty. So going from one of these scenes to the next leaves the board where it is.
 * Everything that changes is between the board and the buttons, where I look and tap.
 */
export function StillScene({ status, isBrief = false, tone = 'plain', children, note, controls }: StillSceneProps) {
  return (
    <div className="scene still">
      {children}
      <div className="caption" aria-live="polite">
        {status !== undefined && <p className={`status ${tone}${isBrief ? ' is-brief' : ''}`}>{status}</p>}
        <div className="note">{note}</div>
      </div>
      {controls}
    </div>
  );
}
