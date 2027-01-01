/** A source of random numbers in [0, 1). Injected so that tests are repeatable. */
export interface RandomSource {
  next(): number;
}

export function randomInt(random: RandomSource, below: number): number {
  return Math.floor(random.next() * below);
}

export function shuffled<T>(items: readonly T[], random: RandomSource): T[] {
  return items
    .map((item) => ({ item, order: random.next() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}
