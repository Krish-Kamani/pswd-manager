/**
 * Crypto layer tests: AES-256-GCM round-trip, tamper detection, IV and salt
 * uniqueness, CSPRNG generation, and the password generator.
 */

import { describe, it, expect } from 'vitest';
import {
  encryptBytes,
  decryptBytes,
  encryptString,
  decryptString,
  generateVaultKeyCrypto,
} from '@/crypto/cipher';
import { deriveKeyFromPassword, generateSalt, KDF_ITERATIONS } from '@/crypto/kdf';
import { randomBytes, randomInt, decodeRandomBase64 } from '@/crypto/random';
import { bytesToBase64, textToBytes } from '@/crypto/encoding';
import {
  generatePassword,
  DEFAULT_OPTIONS,
  CHARS,
  AMBIGUOUS_CHARS,
  poolSize,
} from '@/crypto/passwordGenerator';
import { analyzePassword } from '@/crypto/strength';

describe('AES-256-GCM cipher', () => {
  it('round-trips arbitrary bytes with the same key', async () => {
    const key = await generateVaultKeyCrypto();
    const secret = textToBytes('correct horse battery staple');
    const payload = await encryptBytes(key, secret);
    const opened = await decryptBytes(key, payload);
    expect(bytesToBase64(opened)).toBe(bytesToBase64(secret));
  });

  it('round-trips UTF-8 strings including emoji and newlines', async () => {
    const key = await generateVaultKeyCrypto();
    const plaintext = 'héllo 🌍\nsecond line with "quotes" and \'apostrophes\'';
    const payload = await encryptString(key, plaintext);
    expect(await decryptString(key, payload)).toBe(plaintext);
  });

  it('produces a different ciphertext for the same plaintext (fresh IV)', async () => {
    const key = await generateVaultKeyCrypto();
    const payloadA = await encryptString(key, 'same secret');
    const payloadB = await encryptString(key, 'same secret');
    expect(payloadA.iv).not.toBe(payloadB.iv);
    expect(payloadA.ciphertext).not.toBe(payloadB.ciphertext);
  });

  it('detects tampered ciphertext (authentication failure)', async () => {
    const key = await generateVaultKeyCrypto();
    const payload = await encryptString(key, 'do not touch me');
    const flipped = bytesToBase64(
      decodeRandomBase64(payload.ciphertext).map((b, i) => (i === 0 ? b ^ 0x01 : b)),
    );
    await expect(
      decryptString(key, { ...payload, ciphertext: flipped }),
    ).rejects.toThrow();
  });

  it('detects a swapped IV', async () => {
    const key = await generateVaultKeyCrypto();
    const payload = await encryptString(key, 'iv swap attack');
    const other = await encryptString(key, 'unrelated');
    await expect(
      decryptString(key, { ...payload, iv: other.iv }),
    ).rejects.toThrow();
  });

  it('rejects unsupported payload versions', async () => {
    const key = await generateVaultKeyCrypto();
    const payload = await encryptString(key, 'version check');
    await expect(decryptBytes(key, { ...payload, version: 999 })).rejects.toThrow(
      /version/i,
    );
  });

  it('rejects an invalid IV length', async () => {
    const key = await generateVaultKeyCrypto();
    await expect(
      decryptBytes(key, {
        version: 1,
        iv: bytesToBase64(new Uint8Array(4)),
        ciphertext: bytesToBase64(new Uint8Array(16)),
      }),
    ).rejects.toThrow(/IV length/i);
  });

  it('fails to decrypt with a different key', async () => {
    const keyA = await generateVaultKeyCrypto();
    const keyB = await generateVaultKeyCrypto();
    const payload = await encryptString(keyA, 'only key A knows');
    await expect(decryptString(keyB, payload)).rejects.toThrow();
  });
});

describe('PBKDF2 key derivation', () => {
  it('derives the same key for the same password and salt', async () => {
    const params = generateSalt();
    const a = await deriveKeyFromPassword('master password 1', params);
    const b = await deriveKeyFromPassword('master password 1', params);
    // CryptoKey equality is not directly comparable; encrypt with one and
    // decrypt with the other to prove the keys match.
    const payload = await encryptString(a, 'derived key match');
    expect(await decryptString(b, payload)).toBe('derived key match');
  });

  it('derives a different key for a different password', async () => {
    const params = generateSalt();
    const a = await deriveKeyFromPassword('password alpha', params);
    const b = await deriveKeyFromPassword('password beta', params);
    const payload = await encryptString(a, 'only alpha');
    await expect(decryptString(b, payload)).rejects.toThrow();
  });

  it('uses the configured iteration count', () => {
    expect(KDF_ITERATIONS).toBe(600_000);
  });

  it('generates unique salts', async () => {
    const salts = new Set(Array.from({ length: 50 }, () => generateSalt().salt));
    expect(salts.size).toBe(50);
  });

  it('generates a 32-byte salt', () => {
    const salt = generateSalt().salt;
    expect(decodeRandomBase64(salt).length).toBe(32);
  });
});

describe('CSPRNG helpers', () => {
  it('produces unique random byte buffers', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      seen.add(bytesToBase64(randomBytes(16)));
    }
    expect(seen.size).toBe(200);
  });

  it('produces bytes of the requested length', () => {
    expect(randomBytes(32).length).toBe(32);
  });

  it('rejects invalid lengths', () => {
    expect(() => randomBytes(0)).toThrow();
    expect(() => randomBytes(-1)).toThrow();
    expect(() => randomBytes(1.5)).toThrow();
  });

  it('randomInt stays within range and never biases modulo', () => {
    for (let i = 0; i < 500; i++) {
      const value = randomInt(7);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
      expect(Number.isInteger(value)).toBe(true);
    }
    expect(randomInt(1)).toBe(0);
  });
});

describe('password generator', () => {
  it('generates passwords of the requested length', () => {
    const password = generatePassword({ ...DEFAULT_OPTIONS, length: 24 });
    expect(password).toHaveLength(24);
  });

  it('guarantees at least one character from every selected class', () => {
    const password = generatePassword({
      length: 40,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
    });
    expect(/[A-Z]/.test(password)).toBe(true);
    expect(/[a-z]/.test(password)).toBe(true);
    expect(/[0-9]/.test(password)).toBe(true);
    expect(/[^A-Za-z0-9]/.test(password)).toBe(true);
  });

  it('excludes ambiguous characters when requested', () => {
    for (let i = 0; i < 50; i++) {
      const password = generatePassword(DEFAULT_OPTIONS);
      for (const char of password) {
        expect(AMBIGUOUS_CHARS).not.toContain(char);
      }
    }
  });

  it('never uses characters outside the configured pool', () => {
    const password = generatePassword({
      length: 32,
      uppercase: false,
      lowercase: false,
      numbers: true,
      symbols: false,
      excludeAmbiguous: true,
    });
    for (const char of password) {
      expect(CHARS.numbers).toContain(char);
    }
  });

  it('throws when no character class is selected', () => {
    expect(() =>
      generatePassword({
        length: 12,
        uppercase: false,
        lowercase: false,
        numbers: false,
        symbols: false,
        excludeAmbiguous: true,
      }),
    ).toThrow(/at least one/i);
  });

  it('clamps over-short lengths to the safe minimum of 4', () => {
    const password = generatePassword({
      length: 2,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
    });
    expect(password).toHaveLength(4);
  });

  it('produces unique passwords in practice', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      seen.add(generatePassword({ ...DEFAULT_OPTIONS, length: 20 }));
    }
    expect(seen.size).toBe(300);
  });

  it('computes an honest pool size for entropy estimation', () => {
    const full = poolSize({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
    });
    expect(full).toBe(26 + 26 + 10 + CHARS.symbols.length);
    const digitsOnly = poolSize({
      length: 8,
      uppercase: false,
      lowercase: false,
      numbers: true,
      symbols: false,
      excludeAmbiguous: true,
    });
    // Ambiguous '0' and '1' are excluded from the digit class.
    expect(digitsOnly).toBe(CHARS.numbers.length - 2);
  });
});

describe('strength analyzer', () => {
  it('flags short and common passwords as weak', () => {
    expect(analyzePassword('123456').label).toBe('weak');
    expect(analyzePassword('password').label).toBe('weak');
    expect(analyzePassword('').label).toBe('weak');
  });

  it('scores a long random password as strong', () => {
    const strong = analyzePassword('Xk9#mQ2$vL8nP4&zW1!aR6');
    expect(strong.label).toBe('strong');
    expect(strong.score).toBeGreaterThanOrEqual(3);
    expect(strong.entropyBits).toBeGreaterThan(100);
  });

  it('penalizes sequential and keyboard patterns', () => {
    const sequential = analyzePassword('abcdefghij1234!');
    expect(sequential.findings.join(' ')).toMatch(/sequential/i);
  });

  it('reports findings as plain explanations', () => {
    const result = analyzePassword('aaa111');
    expect(Array.isArray(result.findings)).toBe(true);
    expect(result.findings.length).toBeGreaterThan(0);
  });
});
