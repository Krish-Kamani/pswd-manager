/**
 * Cryptographically secure random generation.
 *
 * Everything security-sensitive must go through `crypto.getRandomValues`.
 * `Math.random()` is never used anywhere in PSWD Manager.
 */

import { base64ToBytes, bytesToBase64 } from './encoding';

/** Generate `length` cryptographically secure random bytes. */
export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0) {
    throw new Error('Random byte length must be a positive integer.');
  }
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

/** Generate a cryptographically secure random hex string of `byteLength` bytes. */
export function randomHex(byteLength: number): string {
  return Array.from(randomBytes(byteLength))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Generate a cryptographically secure random base64 string of `byteLength` bytes. */
export function randomBase64(byteLength: number): string {
  return bytesToBase64(randomBytes(byteLength));
}

/** Parse a base64 random value back into bytes (for tests/verification). */
export function decodeRandomBase64(base64: string): Uint8Array {
  return base64ToBytes(base64);
}

/**
 * Uniform random integer in [0, maxExclusive) using rejection sampling.
 *
 * Rejection sampling avoids the modulo bias that would weaken a naive
 * `value % range` approach. Used by the password generator.
 */
export function randomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('maxExclusive must be a positive integer.');
  }
  if (maxExclusive === 1) return 0;
  // Largest multiple of maxExclusive that fits in 256.
  const limit = 256 - (256 % maxExclusive);
  const buf = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const value = buf[0];
    if (value === undefined) continue;
    if (value < limit) return value % maxExclusive;
  }
}
