import type { Clock } from '../application/clock';
import type { RandomSource } from '../domain/random';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export class SystemClock implements Clock {
  now(): number {
    return Date.now();
  }

  today(): number {
    const now = new Date();
    return Math.floor((now.getTime() - now.getTimezoneOffset() * MINUTE_MS) / DAY_MS);
  }
}

/** Uses the browser's cryptographic generator, so the dice are fair. */
export class SystemRandom implements RandomSource {
  next(): number {
    const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
    return value / 2 ** 32;
  }
}

export function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
