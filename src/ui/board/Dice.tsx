import type { Dice } from '../../domain/dice';
import { COLUMN, HEIGHT } from './geometry';

const SIZE = 32;
const GAP = 6;

/** The pips of each face, on a grid from -1 to 1. */
const CORNERS = [[-1, -1], [1, 1], [1, -1], [-1, 1]] as const;
const FACES: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: CORNERS.slice(0, 2),
  3: [[0, 0], ...CORNERS.slice(0, 2)],
  4: CORNERS,
  5: [[0, 0], ...CORNERS],
  6: [...CORNERS, [-1, 0], [1, 0]],
};

export interface Roll {
  readonly dice: Dice;
  readonly isMine: boolean;
  /** The dice still to play; all of them if left out. */
  readonly remaining?: readonly number[];
}

/** The roll, lying on the board: mine in the right half, the computer's in the left. Used dice fade. */
export function DiceOnBoard({ dice, isMine, remaining = dice.pips }: Roll) {
  const unused = [...remaining];
  const shown = dice.pips.map((die) => {
    const index = unused.indexOf(die);
    if (index >= 0) unused.splice(index, 1);
    return { die, isUsed: index < 0 };
  });
  const center = (isMine ? 10 : 3) * COLUMN;
  const left = center - (shown.length * (SIZE + GAP) - GAP) / 2;
  return (
    <g className={isMine ? 'dice mine' : 'dice'} role="img" aria-label={`Dice: ${dice.toString()}`}>
      {shown.map(({ die, isUsed }, index) => (
        <g
          key={index}
          className={isUsed ? 'is-used' : undefined}
          transform={`translate(${left + index * (SIZE + GAP)} ${(HEIGHT - SIZE) / 2})`}
        >
          <rect width={SIZE} height={SIZE} rx={7} />
          {FACES[die]?.map(([x, y]) => (
            <circle key={`${x}${y}`} cx={SIZE / 2 + x * 9} cy={SIZE / 2 + y * 9} r={3.2} />
          ))}
        </g>
      ))}
    </g>
  );
}
