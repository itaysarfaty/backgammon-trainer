interface TrendLineProps {
  /** From 0 to 1, from my first games to now. */
  readonly shares: readonly number[];
}

const WIDTH = 370;
const HEIGHT = 176;
/** The line stays clear of the edges, so that its two ends can carry their labels. */
const SIDE = 10;
const TOP = 46;
const BOTTOM = 12;
/** The least that the height stands for, so that a small change looks small. */
const MIN_SPAN = 0.3;

/** How many of 10 moves were good, from my first games to now. Both ends say their share, so nothing has to be read off. */
export function TrendLine({ shares }: TrendLineProps) {
  const low = Math.min(...shares);
  const high = Math.max(...shares);
  const spare = Math.max(0, MIN_SPAN - (high - low)) / 2;
  const points = shares.map((share, index) => ({
    share,
    x: SIDE + (index * (WIDTH - 2 * SIDE)) / (shares.length - 1),
    y: TOP + ((high + spare - share) / (high - low + 2 * spare)) * (HEIGHT - TOP - BOTTOM),
  }));
  const ends = points.filter((_, index) => index === 0 || index === points.length - 1);
  return (
    <figure className="trend">
      <figcaption>Good moves</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <path d={`M ${points.map(({ x, y }) => `${x} ${y}`).join(' L ')}`} />
        {ends.map(({ share, x, y }, index) => (
          <g key={index}>
            <circle cx={x} cy={y} r={index === 0 ? 7 : 10} />
            <text x={index === 0 ? x - 7 : x + 10} y={y - 22} textAnchor={index === 0 ? 'start' : 'end'}>
              {inTen(share)} in 10
            </text>
          </g>
        ))}
      </svg>
      <div aria-hidden="true">
        <span>Your first games</span>
        <span>Now</span>
      </div>
    </figure>
  );
}

export function inTen(share: number): number {
  return Math.round(share * 10);
}
