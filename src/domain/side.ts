export type Side = 'white' | 'black';

export function opponentOf(side: Side): Side {
  return side === 'white' ? 'black' : 'white';
}
