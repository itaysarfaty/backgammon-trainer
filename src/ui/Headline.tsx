import type { ReactNode } from 'react';

interface HeadlineProps {
  /** What is going on or what to do next, in a few words. */
  readonly title: string;
  readonly note?: ReactNode;
}

/** Opens a screen that has no board. */
export function Headline({ title, note }: HeadlineProps) {
  return (
    <header className="headline" role="status">
      <h2>{title}</h2>
      <p>{note}</p>
    </header>
  );
}
