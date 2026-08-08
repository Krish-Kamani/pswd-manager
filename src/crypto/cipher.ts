/**
 * AES-256-GCM authenticated encryption.
 *
 * - Every encryption draws a fresh 96-bit IV from `crypto.getRandomValues`.
 * - IVs are never reused with the same key (guaranteed by fresh random IVs
 *   per operation; see SECURITY.md for the bound on entries per key).
 * - GCM authentication detects any tampering or corruption of ciphertext.
 */

import type { EncryptedPayload } from '@/types';
import { bytesToBase64, base64ToBytes, textToBytes, bytesToText } from './encoding';
import { randomBytes } from './random';
import { VAULT_FORMAT_VERSION } from '@/types';

export const GCM_IV_BYTES = 12;
export const VAULT_KEY_BYTES = 32; // 256-bit AES key

/** Encrypt bytes with AES-256-GCM under `key`, returning a fresh-IV payload. */
export async function encryptBytes(
  key: CryptoKey,
  plaintext: Uint8Array,
): Promise<EncryptedPayload> {
  const iv = randomBytes(GCM_IV_BYTES);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext as BufferSource,
  );
  return {
    version: VAULT_FORMAT_VERSION,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

/** Decrypt an AES-256-GCM payload. Throws when authentication fails. */
export async function decryptBytes(
  key: CryptoKey,
  payload: EncryptedPayload,
): Promise<Uint8Array> {
  if (payload.version !== VAULT_FORMAT_VERSION) {
    throw new Error(`Unsupported encrypted payload version: ${payload.version}`);
  }
  const iv = base64ToBytes(payload.iv);
  if (iv.length !== GCM_IV_BYTES) {
    throw new Error('Invalid IV length.');
  }
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    base64ToBytes(payload.ciphertext) as BufferSource,
  );
  return new Uint8Array(plaintext);
}

/** Encrypt a UTF-8 string, returning a versioned payload. */
export async function encryptString(
  key: CryptoKey,
  plaintext: string,
): Promise<EncryptedPayload> {
  return encryptBytes(key, textToBytes(plaintext));
}

/** Decrypt a versioned payload into a UTF-8 string. Throws on tampering. */
export async function decryptString(
  key: CryptoKey,
  payload: EncryptedPayload,
): Promise<string> {
  return bytesToText(await decryptBytes(key, payload));
}

/** Generate a fresh AES-256 key via the Web Crypto API (the correct way). */
export async function generateVaultKeyCrypto(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
