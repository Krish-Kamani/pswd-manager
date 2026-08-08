/**
 * Cryptographically secure password generator.
 *
 * Uses `crypto.getRandomValues` with rejection sampling (no modulo bias).
 * `Math.random()` is never used.
 */

import { randomInt } from './random';

export interface GeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export const CHARS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?~',
} as const;

export const AMBIGUOUS_CHARS = 'Il1O0o|`\'"';

export const DEFAULT_OPTIONS: GeneratorOptions = {
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: true,
};

function poolFor(options: GeneratorOptions): string {
  let pool = '';
  if (options.uppercase) pool += CHARS.uppercase;
  if (options.lowercase) pool += CHARS.lowercase;
  if (options.numbers) pool += CHARS.numbers;
  if (options.symbols) pool += CHARS.symbols;
  if (options.excludeAmbiguous) {
    pool = pool
      .split('')
      .filter((c) => !AMBIGUOUS_CHARS.includes(c))
      .join('');
  }
  return pool;
}

/**
 * Generate a random password satisfying the selected character classes.
 * Every selected class contributes at least one character; the remainder
 * is drawn uniformly from the full pool. Order is then shuffled so the
 * guaranteed characters are not predictably placed.
 */
export function generatePassword(options: GeneratorOptions): string {
  const length = Math.max(4, Math.min(256, Math.floor(options.length)));
  const pool = poolFor(options);
  if (pool.length === 0) {
    throw new Error('Select at least one character class.');
  }

  const requiredSets: string[] = [];
  if (options.uppercase) requiredSets.push(CHARS.uppercase);
  if (options.lowercase) requiredSets.push(CHARS.lowercase);
  if (options.numbers) requiredSets.push(CHARS.numbers);
  if (options.symbols) requiredSets.push(CHARS.symbols);

  const filteredSets = requiredSets.map((set) =>
    options.excludeAmbiguous
      ? set.split('').filter((c) => !AMBIGUOUS_CHARS.includes(c)).join('')
      : set,
  ).filter((set) => set.length > 0);

  if (filteredSets.length > length) {
    throw new Error('Password length is too short for the selected classes.');
  }

  const chars: string[] = [];
  // Guarantee one character from each selected class.
  for (const set of filteredSets) {
    chars.push(set.charAt(randomInt(set.length)));
  }
  // Fill the remainder from the full pool.
  while (chars.length < length) {
    chars.push(pool.charAt(randomInt(pool.length)));
  }
  // Fisher-Yates shuffle using the CSPRNG.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }
  return chars.join('');
}

/** Effective alphabet size, used only for honest entropy estimation. */
export function poolSize(options: GeneratorOptions): number {
  return poolFor(options).length;
}
