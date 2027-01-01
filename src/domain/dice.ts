import { type RandomSource, randomInt } from './random';

export type DiceData = readonly [number, number];

export function rollDie(random: RandomSource): number {
  return 1 + randomInt(random, 6);
}

/** A roll of two dice. The higher die always comes first. */
export class Dice {
  readonly high: number;
  readonly low: number;

  constructor(a: number, b: number) {
    for (const die of [a, b]) {
      if (!Number.isInteger(die) || die < 1 || die > 6) throw new Error(`Invalid die: ${die}`);
    }
    this.high = Math.max(a, b);
    this.low = Math.min(a, b);
  }

  static roll(random: RandomSource): Dice {
    return new Dice(rollDie(random), rollDie(random));
  }

  /** The 21 distinct rolls. */
  static all(): Dice[] {
    const rolls: Dice[] = [];
    for (let high = 1; high <= 6; high++) {
      for (let low = 1; low <= high; low++) rolls.push(new Dice(high, low));
    }
    return rolls;
  }

  get isDouble(): boolean {
    return this.high === this.low;
  }

  /** The dice to play, higher first: four of them for a double. */
  get pips(): number[] {
    return this.isDouble ? [this.high, this.high, this.high, this.high] : [this.high, this.low];
  }

  equals(other: Dice): boolean {
    return this.high === other.high && this.low === other.low;
  }

  toData(): DiceData {
    return [this.high, this.low];
  }

  toString(): string {
    return `${this.high}-${this.low}`;
  }
}
