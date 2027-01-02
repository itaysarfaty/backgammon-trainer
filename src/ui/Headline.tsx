import type { ReactNode } from 'react';

export interface HeadlineProps {
  /** What is going on or what to do next, in a few words. */
  readonly title: string;
  readonly note?: ReactNode;
  /** Waits a moment before it shows, so that something short doesn't flash. */
  readonly isBrief?: boolean;
  readonly tone?: 'plain' | 'good' | 'bad';
}

/** Every screen opens with one of these. It keeps its height, so that the board below stays put. */
export function Headline({ title, note, isBrief = false, tone = 'plain' }: HeadlineProps) {
  return (
    <header className={`headline ${tone}${isBrief ? ' is-brief' : ''}`} role="status">
      <h2>{title}</h2>
      <p>{note}</p>
    </header>
  );
}
