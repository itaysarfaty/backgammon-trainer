export interface Clock {
  /** Milliseconds since the epoch. */
  now(): number;
  /** The local calendar day as a count of days, so that days can be added. */
  today(): number;
}
