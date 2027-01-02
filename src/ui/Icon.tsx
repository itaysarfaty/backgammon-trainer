/** Solid shapes are filled on the current screen, and the details are drawn on top of them. */
const SHAPES = {
  /** A die, a clock turned back, a target, a rising line and two sliders. */
  Play: {
    solid: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    dots: 'M8.5 8.5h.01 M12 12h.01 M15.5 15.5h.01',
  },
  Review: { line: 'M4 12a8 8 0 1 0 2.4-5.7L4 8.5 M4 4v4.5h4.5 M12 8v4l2.5 2' },
  Drill: { solid: 'M12 3.5a8.5 8.5 0 1 0 .01 0z', detail: 'M12 8a4 4 0 1 0 .01 0z', dots: 'M12 12h.01' },
  Progress: { line: 'M3.5 17l5.5-5.5 4 3.5 7-8 M15.5 7H20v4.5' },
  Settings: { line: 'M4 8h7 M17 8h3 M4 16h3 M13 16h7', solid: 'M14 5a3 3 0 1 0 .01 0z M10 13a3 3 0 1 0 .01 0z' },
} as const satisfies Record<string, { line?: string; solid?: string; detail?: string; dots?: string }>;

export type IconName = keyof typeof SHAPES;

export function Icon({ name }: { name: IconName }) {
  const { line, solid, detail, dots }: { line?: string; solid?: string; detail?: string; dots?: string } = SHAPES[name];
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {line && <path d={line} />}
      {solid && <path className="solid" d={solid} />}
      {detail && <path className="detail" d={detail} />}
      {dots && <path className="detail dots" d={dots} />}
    </svg>
  );
}
