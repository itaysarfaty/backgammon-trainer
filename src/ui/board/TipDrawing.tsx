import type { Drawing } from '../tips';
import { CHECKER_RADIUS, COLUMN } from './geometry';
import { StraightArrow } from './MoveArrows';

const COLUMNS = 8;
const HEIGHT = 132;
/** Room for an arrow that leaves the board. */
const WIDTH = (COLUMNS + 1) * COLUMN;
const RADIUS = CHECKER_RADIUS - 1.5;

/** A small piece of a board that shows one tip: the checkers, where they go, and the result in green. */
export function TipDrawing({ drawing }: { drawing: Drawing }) {
  const { isTop = false, mine, theirs = {}, moves = [], exposed = [] } = drawing;
  const place = (column: number, index: number) => {
    const fromEdge = CHECKER_RADIUS + 1 + index * 2 * CHECKER_RADIUS;
    return { x: (column + 0.5) * COLUMN, y: isTop ? fromEdge : HEIGHT - fromEdge };
  };
  const leaving = (column: number) => moves.filter(([from]) => from === column).length;
  const arrows = moves.map(([from, to], index) => {
    const before = moves.slice(0, index);
    const stays = (mine[from] ?? 0) - leaving(from);
    return {
      // They leave from the top of the stack, and land on top of what is there.
      start: place(from, stays + before.filter((each) => each[0] === from).length),
      end: place(to, (mine[to] ?? 0) + (theirs[to] ?? 0) + before.filter((each) => each[1] === to).length),
      isOff: to === COLUMNS,
    };
  });
  const [base, tip] = isTop ? [0, HEIGHT - 12] : [HEIGHT, 12];
  const targets = new Set(moves.map(([, to]) => to));
  return (
    <svg className="tip-drawing shows-best" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {Array.from({ length: COLUMNS }, (_, column) => (
        <path
          key={column}
          className={`triangle ${column % 2 ? 'odd' : 'even'}`}
          d={`M ${column * COLUMN + 1} ${base} h ${COLUMN - 2} L ${(column + 0.5) * COLUMN} ${tip} Z`}
        />
      ))}
      {Array.from({ length: COLUMNS }, (_, column) => (
        <g key={column}>
          {Array.from({ length: theirs[column] ?? 0 }, (_each, index) => {
            const { x, y } = place(column, index);
            return <circle key={index} className="checker black" cx={x} cy={y} r={RADIUS} />;
          })}
          {Array.from({ length: (mine[column] ?? 0) - leaving(column) }, (_each, index) => {
            const { x, y } = place(column, index);
            const look = exposed.includes(column) ? 'mark bad' : targets.has(column) ? 'mark good' : 'checker white';
            return <circle key={index} className={look} cx={x} cy={y} r={RADIUS} />;
          })}
        </g>
      ))}
      {arrows.map(({ start }, index) => (
        <circle key={index} className="arrow-from" cx={start.x} cy={start.y} r={RADIUS} />
      ))}
      {arrows.map(({ start, end, isOff }, index) => (
        <StraightArrow key={index} start={start} end={end} endGap={isOff ? 0 : RADIUS + 1} />
      ))}
      {arrows.map(({ end, isOff }, index) => !isOff && <circle key={index} className="mark good" cx={end.x} cy={end.y} r={RADIUS} />)}
    </svg>
  );
}
