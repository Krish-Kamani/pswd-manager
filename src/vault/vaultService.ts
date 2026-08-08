/**
 * Vault service: vault lifecycle and encrypted entry persistence.
 *
 * Key architecture (see SECURITY.md):
 *
 *   Master password
 *     -> PBKDF2-HMAC-SHA-256 (600k iterations, random salt)
 *     -> Key-encryption key (KEK), never persisted
 *     -> AES-256-GCM wraps the random 256-bit vault key
 *     -> Wrapped vault key + salt persisted in vault metadata
 *     -> Vault key (non-extractable CryptoKey, memory only while unlocked)
 *     -> AES-256-GCM encrypts every entry
 *
 * The master password is never stored. The vault key is created as a
 * non-extractable CryptoKey; raw key bytes are zeroed immediately after
 * import. There is no password reset path that bypasses encryption.
 */

import {
  deriveKeyFromPassword,
  generateSalt,
} from '@/crypto/kdf';
import {
  decryptBytes,
  encryptBytes,
  decryptString,
  encryptString,
  VAULT_KEY_BYTES,
} from '@/crypto/cipher';
import { randomBytes } from '@/crypto/random';
import { db, type EntryRecord, type MetaRecord } from '@/database/db';
import {
  VAULT_FORMAT_VERSION,
  type VaultEntry,
  type VaultMetadata,
} from '@/types';

export const MIN_MASTER_PASSWORD_LENGTH = 8;

export class VaultError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultError';
  }
}

/** Generic unlock failure; never distinguishes wrong password from corruption. */
export class UnlockError extends VaultError {
  constructor() {
    super(
      'Unable to unlock vault. The password may be incorrect, or the vault may be corrupted.',
    );
    this.name = 'UnlockError';
  }
}

export class VaultVersionError extends VaultError {
  constructor(version: unknown) {
    super(`Unsupported vault version: ${String(version)}`);
    this.name = 'VaultVersionError';
  }
}

/** Holds the decrypted vault key for the duration of an unlocked session. */
export interface VaultSession {
  key: CryptoKey;
  metadata: VaultMetadata;
}

export interface UnlockedVault {
  session: VaultSession;
  entries: VaultEntry[];
}

/** Generate a fresh random, non-extractable AES-256 vault key. */
export async function createVaultKey(): Promise<{
  key: CryptoKey;
  wrapBytes: (key: CryptoKey) => Promise<{ wrappedKey: string; iv: string }>;
}> {
  const raw = randomBytes(VAULT_KEY_BYTES);
  const key = await crypto.subtle.importKey(
    'raw',
    raw as BufferSource,
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  );
  return {
    key,
    wrapBytes: async (kek: CryptoKey) => {
      const payload = await encryptBytes(kek, raw);
      raw.fill(0); // Zero the raw key bytes as soon as they are wrapped.
      return { wrappedKey: payload.ciphertext, iv: payload.iv };
    },
  };
}

/** Enforce a sane minimum for the master password. */
function assertValidMasterPassword(password: string): void {
  if (!password || password.length < MIN_MASTER_PASSWORD_LENGTH) {
    throw new VaultError(
      `Master password must be at least ${MIN_MASTER_PASSWORD_LENGTH} characters.`,
    );
  }
}

export async function hasVault(): Promise<boolean> {
  return (await db.meta.get('main')) !== undefined;
}

export async function loadMetadata(): Promise<VaultMetadata | null> {
  const record = await db.meta.get('main');
  return record?.metadata ?? null;
}

/** Encrypt a single entry under the vault key. */
export async function encryptEntry(
  key: CryptoKey,
  entry: VaultEntry,
): Promise<EntryRecord> {
  const payload = await encryptString(key, JSON.stringify(entry));
  return { id: entry.id, payload };
}

/** Decrypt a single stored record. Throws on tampering or corruption. */
export async function decryptEntry(
  key: CryptoKey,
  record: EntryRecord,
): Promise<VaultEntry> {
  let parsed: unknown;
  try {
    const json = await decryptString(key, record.payload);
    parsed = JSON.parse(json);
  } catch {
    throw new VaultError('A vault entry could not be decrypted.');
  }
  if (!isVaultEntry(parsed)) {
    throw new VaultError('A vault entry has an invalid structure.');
  }
  if (parsed.id !== record.id) {
    throw new VaultError('A vault entry id mismatch was detected.');
  }
  return parsed;
}

function isVaultEntry(value: unknown): value is VaultEntry {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    (v.type === 'login' || v.type === 'secure_note') &&
    typeof v.title === 'string' &&
    typeof v.createdAt === 'number' &&
    typeof v.updatedAt === 'number' &&
    typeof v.favorite === 'boolean' &&
    Array.isArray(v.tags)
  );
}

/**
 * Create a new encrypted vault.
 * Optionally seeds `seedEntries` (used by demo mode) before unlocking.
 */
export async function createVault(
  masterPassword: string,
  seedEntries: VaultEntry[] = [],
): Promise<UnlockedVault> {
  assertValidMasterPassword(masterPassword);
  if (await hasVault()) {
    throw new VaultError('A vault already exists on this device.');
  }

  const params = generateSalt();
  const kek = await deriveKeyFromPassword(masterPassword, params);
  const { key, wrapBytes } = await createVaultKey();
  const wrapped = await wrapBytes(kek);

  const now = Date.now();
  const metadata: VaultMetadata = {
    version: VAULT_FORMAT_VERSION,
    wrappedKey: wrapped.wrappedKey,
    wrappedKeyIv: wrapped.iv,
    kdf: params,
    createdAt: now,
    updatedAt: now,
  };

  const record: MetaRecord = { key: 'main', metadata, updatedAt: now };
  const entryRecords: EntryRecord[] = [];
  for (const entry of seedEntries) {
    entryRecords.push(await encryptEntry(key, entry));
  }

  await db.transaction('rw', db.meta, db.entries, async () => {
    await db.meta.put(record);
    await db.entries.bulkPut(entryRecords);
  });

  return { session: { key, metadata }, entries: [...seedEntries] };
}

/**
 * Unlock the vault.
 * Any AES-GCM failure (wrong password, tampering, corruption) surfaces as
 * one generic `UnlockError`. KDF cost provides natural throttling; an
 * in-memory cooldown adds a short backoff after repeated failures.
 */
export async function unlockVault(masterPassword: string): Promise<UnlockedVault> {
  const cooldown = getCooldownMs();
  if (cooldown > 0) {
    throw new VaultError(`Try again in ${Math.ceil(cooldown / 1000)} seconds.`);
  }

  const metadata = await loadMetadata();
  if (!metadata) {
    throw new VaultError('No vault found on this device.');
  }
  if (metadata.version !== VAULT_FORMAT_VERSION) {
    throw new VaultVersionError(metadata.version);
  }

  let kek: CryptoKey;
  try {
    kek = await deriveKeyFromPassword(masterPassword, metadata.kdf);
  } catch {
    throw new UnlockError();
  }

  let rawKey: Uint8Array;
  try {
    rawKey = await decryptBytes(kek, {
      version: metadata.version,
      iv: metadata.wrappedKeyIv,
      ciphertext: metadata.wrappedKey,
    });
  } catch {
    recordFailure();
    throw new UnlockError();
  }

  if (rawKey.length !== VAULT_KEY_BYTES) {
    rawKey.fill(0);
    recordFailure();
    throw new UnlockError();
  }

  const key = await crypto.subtle.importKey(
    'raw',
    rawKey as BufferSource,
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  );
  rawKey.fill(0);

  const records = await db.entries.toArray();
  const entries: VaultEntry[] = [];
  try {
    for (const record of records) {
      entries.push(await decryptEntry(key, record));
    }
  } catch (error) {
    recordFailure();
    throw new UnlockError();
  }

  resetFailures();
  return { session: { key, metadata }, entries };
}

/** Persist a new or updated entry (encrypted) to IndexedDB. */
export async function persistEntry(
  key: CryptoKey,
  entry: VaultEntry,
): Promise<void> {
  const record = await encryptEntry(key, entry);
  await db.entries.put(record);
  await db.meta.update('main', { updatedAt: Date.now() });
}

/** Persist many entries at once (used by backup import). */
export async function persistEntries(
  key: CryptoKey,
  entries: VaultEntry[],
): Promise<void> {
  const records: EntryRecord[] = [];
  for (const entry of entries) {
    records.push(await encryptEntry(key, entry));
  }
  await db.transaction('rw', db.entries, async () => {
    await db.entries.bulkPut(records);
  });
}

/** Delete an entry record by id. */
export async function deleteEntryRecord(id: string): Promise<void> {
  await db.entries.delete(id);
}

/** Permanently delete the vault and all ciphertext on this device. */
export async function deleteVault(): Promise<void> {
  try {
    await db.delete();
  } catch {
    // Nothing to delete; fall through so the fresh-vault flow can proceed.
  }
  // Dexie leaves the instance closed after delete(); reopen so a new vault
  // can be created on the same page session.
  await db.open();
}

/**
 * Verify a master password without unlocking the session.
 *
 * Used as a confirmation gate before sensitive operations such as export.
 * Deliberately returns only a boolean: a wrong password and a corrupted
 * vault both surface as `false` so nothing about the vault is leaked.
 */
export async function verifyMasterPassword(masterPassword: string): Promise<boolean> {
  const metadata = await loadMetadata();
  if (!metadata || metadata.version !== VAULT_FORMAT_VERSION) return false;
  try {
    const kek = await deriveKeyFromPassword(masterPassword, metadata.kdf);
    const rawKey = await decryptBytes(kek, {
      version: metadata.version,
      iv: metadata.wrappedKeyIv,
      ciphertext: metadata.wrappedKey,
    });
    const valid = rawKey.length === VAULT_KEY_BYTES;
    rawKey.fill(0);
    return valid;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// In-memory unlock throttling (backoff). Resets when the page is reloaded.
// ---------------------------------------------------------------------------

let consecutiveFailures = 0;
let lastFailureAt = 0;

const COOLDOWN_START_FAILURES = 3;
const COOLDOWN_PER_FAILURE_MS = 1_000;

function recordFailure(): void {
  consecutiveFailures += 1;
  lastFailureAt = Date.now();
}

function resetFailures(): void {
  consecutiveFailures = 0;
  lastFailureAt = 0;
}

function getCooldownMs(): number {
  if (consecutiveFailures < COOLDOWN_START_FAILURES) return 0;
  const base = (consecutiveFailures - COOLDOWN_START_FAILURES + 1) * COOLDOWN_PER_FAILURE_MS;
  const elapsed = Date.now() - lastFailureAt;
  return Math.max(0, base - elapsed);
}
