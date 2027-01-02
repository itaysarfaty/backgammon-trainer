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

/** The other faces that a die shows while it rolls, one after the other. */
const ROLLING_FACES = [1, 2, 3];

export interface Roll {
  readonly dice: Dice;
  readonly isMine: boolean;
  /** The moves still to play; all of them if left out. */
  readonly remaining?: readonly number[];
  /** Rolls the dice when they first appear. */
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
            {isThrown &&
              ROLLING_FACES.map((step) => (
                <g key={step} className="rolling-face">
                  <DieFace die={((die - 1 + (index === 0 ? step : 6 - step)) % 6) + 1} size={SIZE} />
                </g>
              ))}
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

/** With a double, each die stands for two moves, so it can also be half used. */
function useOfDie(dice: Dice, remaining: readonly number[], index: 0 | 1): 'is-unused' | 'is-half-used' | 'is-used' {
  if (!dice.isDouble) return remaining.includes(index === 0 ? dice.high : dice.low) ? 'is-unused' : 'is-used';
  const movesLeft = index === 0 ? remaining.length - 2 : remaining.length;
  if (movesLeft <= 0) return 'is-used';
  return movesLeft === 1 ? 'is-half-used' : 'is-unused';
}
