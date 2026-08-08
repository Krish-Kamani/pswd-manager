/**
 * Local password strength analysis.
 *
 * The analyzer considers length, character-class diversity, repeated
 * characters, sequential/keyboard patterns, and a small embedded list of
 * common passwords. Everything runs locally; no password ever leaves the
 * device.
 *
 * Entropy is reported as an estimate in bits, not as a cracking time.
 * PSWD Manager deliberately does not claim exact password-cracking times,
 * which are hardware- and corpus-dependent.
 */

import { COMMON_PASSWORDS } from '@/data/commonPasswords';

export type StrengthLabel = 'weak' | 'fair' | 'good' | 'strong';

export interface StrengthResult {
  /** 0-4 bucket used for the meter. */
  score: 0 | 1 | 2 | 3 | 4;
  label: StrengthLabel;
  /** Estimated entropy in bits (upper bound on uniform-random equivalent). */
  entropyBits: number;
  /** Human-readable findings, used for audit explanations. */
  findings: string[];
}

const KEYBOARD_ROWS = [
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
];

const SEQUENCES = [
  'abcdefghijklmnopqrstuvwxyz',
  '0123456789',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
];

function hasSequentialPattern(password: string): boolean {
  const lower = password.toLowerCase();
  for (const seq of SEQUENCES) {
    for (let i = 0; i + 3 <= seq.length; i++) {
      const chunk = seq.slice(i, i + 3);
      if (lower.includes(chunk) || lower.includes(reverse(chunk))) {
        return true;
      }
    }
  }
  return false;
}

function reverse(s: string): string {
  return s.split('').reverse().join('');
}

function hasKeyboardPattern(password: string): boolean {
  const lower = password.toLowerCase();
  for (const row of KEYBOARD_ROWS) {
    for (let i = 0; i + 3 <= row.length; i++) {
      const chunk = row.slice(i, i + 3);
      if (lower.includes(chunk) || lower.includes(reverse(chunk))) {
        return true;
      }
    }
  }
  return false;
}

function maxRunLength(password: string): number {
  let max = 1;
  let run = 1;
  for (let i = 1; i < password.length; i++) {
    if (password[i] === password[i - 1]) {
      run += 1;
      max = Math.max(max, run);
    } else {
      run = 1;
    }
  }
  return max;
}

function distinctClassCount(password: string): number {
  let count = 0;
  if (/[a-z]/.test(password)) count += 1;
  if (/[A-Z]/.test(password)) count += 1;
  if (/[0-9]/.test(password)) count += 1;
  if (/[^a-zA-Z0-9]/.test(password)) count += 1;
  return count;
}

function poolFor(password: string): number {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 32;
  return pool;
}

function isCommonPassword(password: string): boolean {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.includes(lower)) return true;
  return COMMON_PASSWORDS.some(
    (common) => common.length >= 5 && lower.includes(common),
  );
}

/**
 * Analyze a password. `password` must be a non-empty string.
 */
export function analyzePassword(password: string): StrengthResult {
  const findings: string[] = [];
  const length = password.length;

  // Estimated entropy: uniform-random-equivalent upper bound.
  const pool = poolFor(password);
  const entropyBits = length > 0 ? length * Math.log2(Math.max(pool, 2)) : 0;

  let score = 0;

  if (length === 0) {
    return {
      score: 0,
      label: 'weak',
      entropyBits: 0,
      findings: ['Missing password'],
    };
  }

  // Length thresholds (OWASP-inspired minimums).
  if (length < 8) {
    findings.push('Too short (fewer than 8 characters)');
  } else if (length < 12) {
    score = Math.min(score + 1, 4);
    findings.push('Acceptable length, but 12+ characters is safer');
  } else {
    score = Math.min(score + 2, 4);
  }
  if (length >= 16) {
    score = Math.min(score + 1, 4);
  }

  const classes = distinctClassCount(password);
  if (classes >= 3) score = Math.min(score + 1, 4);
  if (classes < 2) {
    findings.push('Only one character class used');
  }

  if (isCommonPassword(password)) {
    score = 0;
    findings.push('This password is in a list of common weak passwords');
  }

  const run = maxRunLength(password);
  if (run >= 3) {
    score = Math.max(0, score - 1);
    findings.push(`Repeated character ${run} times in a row`);
  }

  if (hasSequentialPattern(password)) {
    score = Math.max(0, score - 1);
    findings.push('Contains a sequential pattern (abc, 123, ...)');
  }

  if (hasKeyboardPattern(password)) {
    score = Math.max(0, score - 1);
    findings.push('Contains an adjacent keyboard pattern (qwerty, ...)');
  }

  // Cap: entropy of 80+ bits with good structure = strong.
  const label: StrengthLabel =
    score === 0 ? 'weak' : score <= 1 ? 'fair' : score <= 2 ? 'good' : 'strong';

  return { score: score as 0 | 1 | 2 | 3 | 4, label, entropyBits, findings };
}
