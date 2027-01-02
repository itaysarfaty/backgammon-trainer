export interface Action {
  readonly name: string;
  /** Left out while it does nothing. The button is then dimmed and keeps its place. */
  readonly onPress?: (() => void) | undefined;
}

/** Several of one kind, to go back and forward between. */
export interface Pages {
  /** What they are, in one word. */
  readonly name: string;
  readonly index: number;
  readonly count: number;
  readonly onChange: (index: number) => void;
}

export interface ButtonsProps {
  /** Goes back, or does less than the main one. */
  readonly back?: Action | undefined;
  /** What I mostly come here to do. */
  readonly main: Action;
  /** Leads on, when that isn't the main thing to do. */
  readonly next?: Action | undefined;
  readonly pages?: Pages | undefined;
}

/**
 * A row of buttons, the same on every screen. The main one is dark and wide, and the others are light and small. What
 * goes back is on the left, and what leads on is on the right.
 */
export function Buttons({ back, main, next, pages }: ButtonsProps) {
  return (
    <>
      {back && <ActionButton {...back} />}
      <ActionButton {...main} isMain />
      {next && <ActionButton {...next} />}
      {pages && <Arrows {...pages} />}
    </>
  );
}

function ActionButton({ name, onPress, isMain = false }: Action & { readonly isMain?: boolean }) {
  return (
    <button type="button" className={isMain ? 'primary' : undefined} disabled={!onPress} onClick={onPress}>
      {name}
    </button>
  );
}

/** Back and forward. An arrow that leads nowhere is dimmed and keeps its place. */
function Arrows({ name, index, count, onChange }: Pages) {
  const arrow = (label: string, to: number, path: string) => (
    <button
      type="button"
      className="primary"
      aria-label={`${label} ${name}`}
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
      {arrow('Previous', index - 1, 'M15 5l-7 7 7 7')}
      <span className="visually-hidden">
        {name} {index + 1} of {count}
      </span>
      {arrow('Next', index + 1, 'M9 5l7 7-7 7')}
    </div>
  );
}
