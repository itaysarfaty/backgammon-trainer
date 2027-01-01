import type { Dice } from '../../domain/dice';
import { COLUMN } from './geometry';
import { useBoardLayout } from './layout-context';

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
  /** The moves still to play; all of them if left out. */
  readonly remaining?: readonly number[];
  /** Throws the dice onto the board when they first appear. */
  readonly isThrown?: boolean;
}

/** The two dice, lying on the board: mine in the right half, the computer's in the left. Used dice fade. */
export function DiceOnBoard({ dice, isMine, remaining = dice.pips, isThrown = false }: Roll) {
  const { middle } = useBoardLayout();
  const left = (isMine ? 10 : 3) * COLUMN - SIZE - GAP / 2;
  const shown = [
    { die: dice.high, use: useOfDie(dice, remaining, 0) },
    { die: dice.low, use: useOfDie(dice, remaining, 1) },
  ];
  return (
    <g
      className={['dice', isMine && 'mine', isThrown && 'is-thrown'].filter(Boolean).join(' ')}
      role="img"
      aria-label={`Dice: ${dice.toString()}`}
    >
      {shown.map(({ die, use }, index) => (
        <g key={index} transform={`translate(${left + index * (SIZE + GAP)} ${middle - SIZE / 2})`}>
          <g className={`die ${use}`}>
            <DieFace die={die} size={SIZE} />
          </g>
        </g>
      ))}
    </g>
  );
}

function DieFace({ die, size }: { die: number; size: number }) {
  return (
    <>
      <rect width={size} height={size} rx={size / 16} />
      {FACES[die]?.map(([x, y]) => (
        <circle key={`${x}${y}`} cx={size * (0.5 + x * 0.28)} cy={size * (0.5 + y * 0.28)} r={size / 10} />
      ))}
    </>
  );
}

/** The dice that a move takes, as large as a checker together: one, two side by side, or up to four in two rows. */
export function DiceOfMove({ dice, x, y }: { dice: readonly number[]; x: number; y: number }) {
  const size = dice.length === 1 ? 15 : 12.5;
  const step = size + 1;
  const rows = Math.ceil(dice.length / 2);
  return (
    <g className="dice mine is-small">
      {dice.map((die, index) => {
        const row = Math.floor(index / 2);
        const inRow = Math.min(2, dice.length - row * 2);
        const left = x - (inRow * step - 1) / 2 + (index % 2) * step;
        const top = y - (rows * step - 1) / 2 + row * step;
        return (
          <g key={index} transform={`translate(${left} ${top})`}>
            <DieFace die={die} size={size} />
          </g>
        );
      })}
    </g>
  );
}

/** With a double, each die stands for two moves, so it can also be half used. */
function useOfDie(dice: Dice, remaining: readonly number[], index: 0 | 1): 'is-unused' | 'is-half-used' | 'is-used' {
  if (!dice.isDouble) return remaining.includes(index === 0 ? dice.high : dice.low) ? 'is-unused' : 'is-used';
  const movesLeft = index === 0 ? remaining.length - 2 : remaining.length;
  if (movesLeft <= 0) return 'is-used';
  return movesLeft === 1 ? 'is-half-used' : 'is-unused';
}
