/**
 * Password-based key derivation (KDF).
 *
 * Actual KDF used: PBKDF2-HMAC-SHA-256 (600,000 iterations, 32-byte salt).
 *
 * Web Crypto does not expose Argon2id, so PSWD Manager intentionally uses the
 * documented PBKDF2 fallback rather than claiming Argon2id support or pulling
 * in a third-party WASM implementation. This is disclosed in SECURITY.md.
 *
 * A random salt is generated for every vault and every unlock-time derivation
 * is fed the stored salt, so the same master password never produces the same
 * key across vaults.
 */

import type { KdfParameters } from '@/types';
import { textToBytes, bytesToBase64 } from './encoding';
import { randomBytes } from './random';

export const KDF_ITERATIONS = 600_000;
export const KDF_SALT_BYTES = 32;
export const KDF_HASH = 'SHA-256' as const;
export const KDF_NAME = 'PBKDF2-SHA256' as const;

export interface DerivedKeyMaterial {
  /** AES-GCM key usable only for wrapping/unwrapping the vault key. */
  key: CryptoKey;
  /** The KDF parameters used (for persistence in vault metadata). */
  params: KdfParameters;
}

/** Generate a fresh random salt for a new vault. */
export function generateSalt(): KdfParameters {
  return {
    name: KDF_NAME,
    iterations: KDF_ITERATIONS,
    salt: bytesToBase64(randomBytes(KDF_SALT_BYTES)),
    hash: KDF_HASH,
  };
}

/**
 * Derive an AES-256 key from a master password plus KDF parameters.
 *
 * The PBKDF2 base key and the raw password material are scoped strictly
 * inside this function so they can be garbage collected after derivation.
 * The master password itself is never stored or logged.
 */
export async function deriveKeyFromPassword(
  masterPassword: string,
  params: KdfParameters,
): Promise<CryptoKey> {
  if (params.name !== KDF_NAME) {
    throw new Error(`Unsupported KDF: ${params.name}`);
  }
  const material = textToBytes(masterPassword);
  const baseKey = await crypto.subtle.importKey(
    'raw',
    material as BufferSource,
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: Uint8Array.from(
        atob(params.salt),
        (c) => c.charCodeAt(0),
      ) as BufferSource,
      iterations: params.iterations,
      hash: params.hash,
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
