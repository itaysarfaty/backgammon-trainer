export const SIDES = ['white', 'black'] as const;

export type Side = (typeof SIDES)[number];

export function opponentOf(side: Side): Side {
  return side === 'white' ? 'black' : 'white';
}
