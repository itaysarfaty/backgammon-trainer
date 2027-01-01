interface PagerProps {
  /** What the pages are, such as "Mistake". */
  readonly name: string;
  readonly index: number;
  readonly count: number;
  readonly onChange: (index: number) => void;
}

/** Steps through a few pages. Both buttons always keep their place. */
export function Pager({ name, index, count, onChange }: PagerProps) {
  const button = (label: string, to: number, path: string) => (
    <button
      type="button"
      className="primary"
      aria-label={`${label} ${name.toLowerCase()}`}
      disabled={to < 0 || to >= count}
      onClick={() => {
        onChange(to);
      }}
    >
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
  return (
    <div className="pager">
      {button('Previous', index - 1, 'M15 5l-7 7 7 7')}
      <span role="status">
        {name} {index + 1} of {count}
      </span>
      {button('Next', index + 1, 'M9 5l7 7-7 7')}
    </div>
  );
}
