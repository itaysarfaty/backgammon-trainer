import type { ReactNode } from 'react';

interface ScreenTitleProps {
  readonly title: string;
  /** How far along it is. */
  readonly children?: ReactNode;
  /** Leaves something that I can stop at any time. */
  readonly onStop?: (() => void) | undefined;
}

/** A small title that stays the same. What changes is said right above the buttons. See StillScene. */
export function ScreenTitle({ title, children, onStop }: ScreenTitleProps) {
  return (
    <header className="screen-title">
      <h2>{title}</h2>
      {children}
      {onStop && (
        <button type="button" className="in-text" onClick={onStop}>
          Stop
        </button>
      )}
    </header>
  );
}
