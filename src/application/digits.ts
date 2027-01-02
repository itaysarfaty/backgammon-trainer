/**
 * Packs whole numbers that each have a known number of possible values, using no more space than the values need: a
 * choice out of 21 takes 4.4 bits. Together they form one large number, with the first value as its last digit.
 */
export class DigitWriter {
  private readonly digits: { readonly value: number; readonly base: number }[] = [];

  /** Adds a value from 0 up to below the base. */
  put(value: number, base: number): void {
    if (!Number.isInteger(value) || value < 0 || value >= base) throw new Error(`${value} is not a digit of ${base}`);
    this.digits.push({ value, base });
  }

  /** Adds a number below 8192 whose size isn't known. Small ones take less space. */
  putSmall(value: number): void {
    const bits = value === 0 ? 0 : Math.floor(Math.log2(value)) + 1;
    this.put(bits, SIZES);
    if (bits > 1) this.put(value - 2 ** (bits - 1), 2 ** (bits - 1));
  }

  putSigned(value: number): void {
    this.putSmall(Math.abs(value));
    if (value !== 0) this.put(value < 0 ? 1 : 0, 2);
  }

  toBytes(): Uint8Array<ArrayBuffer> {
    const whole = this.digits.reduceRight((sum, { value, base }) => sum * BigInt(base) + BigInt(value), 0n);
    const hex = whole.toString(16);
    const pairs = hex.padStart(hex.length + (hex.length % 2), '0').match(/../g) ?? [];
    return Uint8Array.from(pairs, (pair) => parseInt(pair, 16));
  }
}

/** Reads the values back, with the same bases in the same order. */
export class DigitReader {
  /** The large number in parts, the lowest first. Small enough that no step of a division loses precision. */
  private readonly parts: number[] = [];

  constructor(bytes: Uint8Array) {
    for (let end = bytes.length; end > 0; end -= 3) {
      this.parts.push((bytes[end - 1] ?? 0) + (bytes[end - 2] ?? 0) * 2 ** 8 + (bytes[end - 3] ?? 0) * 2 ** 16);
    }
  }

  get(base: number): number {
    const { parts } = this;
    let rest = 0;
    for (let index = parts.length - 1; index >= 0; index--) {
      const value = rest * 2 ** 24 + (parts[index] ?? 0);
      const quotient = Math.floor(value / base);
      parts[index] = quotient;
      rest = value - quotient * base;
    }
    while (parts.at(-1) === 0) parts.pop();
    return rest;
  }

  getSmall(): number {
    const bits = this.get(SIZES);
    return bits < 2 ? bits : 2 ** (bits - 1) + this.get(2 ** (bits - 1));
  }

  getSigned(): number {
    const size = this.getSmall();
    return size !== 0 && this.get(2) === 1 ? -size : size;
  }
}

/** Numbers of 0 to 13 bits. */
const SIZES = 14;
