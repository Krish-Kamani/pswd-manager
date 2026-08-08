/**
 * Byte/text encoding helpers used by the crypto layer.
 * Base64 is used only for durable storage of binary ciphertext.
 */

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Convert a UTF-8 string to bytes. */
export function textToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** Convert bytes to a UTF-8 string. */
export function bytesToText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

/** Convert bytes to base64 (standard alphabet, no line breaks). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Convert base64 to bytes. Throws on malformed input. */
export function base64ToBytes(base64: string): Uint8Array {
  const normalized = base64.replace(/\s+/g, '');
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Convert a hex string to bytes. */
export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error('Hex string must have an even length.');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    const byte = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) {
      throw new Error('Hex string contains non-hex characters.');
    }
    bytes[i] = byte;
  }
  return bytes;
}

/** Convert bytes to a lowercase hex string. */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** True when the string looks like well-formed base64 of plausible length. */
export function isBase64(value: string): boolean {
  if (value.length === 0) return false;
  return value.split('').every((c) => BASE64_CHARS.includes(c)) &&
    value.length % 4 === 0;
}
