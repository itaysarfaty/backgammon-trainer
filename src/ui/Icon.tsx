const PATHS = {
  /** A die, a board seen again, a target and a rising line. */
  Play: 'M5 5h14v14H5z M9 9h.01 M15 15h.01 M12 12h.01',
  Review: 'M4 12a8 8 0 1 0 2.5-5.8 M4 4v4h4 M12 8v4l3 2',
  Drill: 'M12 3a9 9 0 1 0 .01 0z M12 8a4 4 0 1 0 .01 0z M12 12h.01',
  Progress: 'M4 17l5-5 4 3 7-8 M15 7h5v5',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
