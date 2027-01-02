import type { ReactNode } from 'react';
import { Headline, type HeadlineProps } from '../Headline';

interface StillSceneProps extends Omit<HeadlineProps, 'note'> {
  /** The board, with what belongs right above it. */
  readonly children: ReactNode;
  /** What to read with the board, in up to two lines. */
  readonly caption: ReactNode;
  /** What to press. */
  readonly controls: ReactNode;
}

/**
 * A board that never moves, whatever the words and buttons around it say: each of them has a place of a fixed
 * height, which stays when it's empty. So going from one of these scenes to the next leaves the board where it is.
 */
export function StillScene({ children, caption, controls, ...headline }: StillSceneProps) {
  return (
    <div className="scene still">
      <Headline {...headline} />
      {children}
      <div className="caption" aria-live="polite">
        {caption}
      </div>
      {controls}
    </div>
  );
}
