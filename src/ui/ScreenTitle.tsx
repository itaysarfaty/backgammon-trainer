import type { ReactNode } from 'react';

interface ScreenTitleProps {
  readonly title: string;
  /** How far along it is. */
  readonly children?: ReactNode;
}

/** A small title that stays the same. What changes is said right above the buttons. See StillScene. */
export function ScreenTitle({ title, children }: ScreenTitleProps) {
  return (
    <header className="screen-title">
      <h2>{title}</h2>
      {children}
    </header>
  );
}
