/**
 * Encrypted vault backup: export and import.
 *
 * The backup format mirrors the on-device encrypted storage:
 *
 *   {
 *     format: 'pswd-manager-backup',
 *     app: 'PSWD Manager',
 *     version: 1,
 *     exportedAt: number,
 *     metadata: VaultMetadata,   // salt, KDF params, wrapped vault key
 *     entries: EncryptedPayload[] // ciphertext only
 *   }
 *
 * No plaintext credentials are ever exported. The backup can only be
 * opened with the master password that encrypted the wrapped vault key.
 */

import { db, type EntryRecord, type MetaRecord } from '@/database/db';
import {
  VAULT_FORMAT_VERSION,
  type VaultMetadata,
  type BackupBundle,
} from '@/types';
import { VaultVersionError } from './vaultService';

export type { BackupBundle } from '@/types';

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

/** Read the current vault and serialize it as an encrypted backup bundle. */
export async function exportBackup(): Promise<BackupBundle> {
  const meta = await db.meta.get('main');
  if (!meta) {
    throw new BackupError('No vault exists to export.');
  }
  const records = await db.entries.toArray();
  const entries = records.map((record) => ({
    id: record.id,
    payload: record.payload,
  }));

  return {
    format: 'pswd-manager-backup',
    app: 'PSWD Manager',
    version: VAULT_FORMAT_VERSION,
    exportedAt: Date.now(),
    metadata: meta.metadata,
    entries,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isBase64ish(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function validatePayload(payload: unknown): asserts payload is { version: number; iv: string; ciphertext: string } {
  if (!isRecord(payload)) throw new BackupError('Entry payload is not an object.');
  if (payload.version !== VAULT_FORMAT_VERSION) {
    throw new VaultVersionError(payload.version);
  }
  if (!isBase64ish(payload.iv) || !isBase64ish(payload.ciphertext)) {
    throw new BackupError('Entry payload fields are invalid.');
  }
}

function validateMetadata(metadata: unknown): asserts metadata is VaultMetadata {
  if (!isRecord(metadata)) throw new BackupError('Backup metadata is missing.');
  if (metadata.version !== VAULT_FORMAT_VERSION) {
    throw new VaultVersionError(metadata.version);
  }
  const kdf = metadata.kdf;
  if (!isRecord(kdf)) throw new BackupError('KDF parameters are missing.');
  if (kdf.name !== 'PBKDF2-SHA256') {
    throw new BackupError(`Unsupported KDF: ${String(kdf.name)}`);
  }
  if (kdf.hash !== 'SHA-256') {
    throw new BackupError(`Unsupported KDF hash: ${String(kdf.hash)}`);
  }
  if (!Number.isInteger(kdf.iterations) || (kdf.iterations as number) <= 0) {
    throw new BackupError('KDF iteration count is invalid.');
  }
  if (!isBase64ish(kdf.salt) || !isBase64ish(metadata.wrappedKey) || !isBase64ish(metadata.wrappedKeyIv)) {
    throw new BackupError('Backup cryptographic metadata is invalid.');
  }
}

/**
 * Parse and validate a raw imported file into a backup bundle.
 * Throws BackupError/VaultVersionError with a user-safe message otherwise.
 */
export function parseBackup(raw: string | ArrayBuffer): BackupBundle {
  let parsed: unknown;
  try {
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('The file is not valid JSON.');
  }

  if (!isRecord(parsed)) throw new BackupError('The backup file is empty or invalid.');
  if (parsed.format !== 'pswd-manager-backup') {
    throw new BackupError('This file is not a PSWD Manager backup.');
  }
  if (parsed.app !== 'PSWD Manager') {
    throw new BackupError('This file was not created by PSWD Manager.');
  }
  if (parsed.version !== VAULT_FORMAT_VERSION) {
    throw new VaultVersionError(parsed.version);
  }

  validateMetadata(parsed.metadata);
  if (!Array.isArray(parsed.entries)) {
    throw new BackupError('Backup entries are missing.');
  }

  const ids = new Set<string>();
  for (const entry of parsed.entries) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || entry.id.length === 0) {
      throw new BackupError('Backup contains an invalid entry.');
    }
    if (ids.has(entry.id)) {
      throw new BackupError('Backup contains duplicate entries.');
    }
    ids.add(entry.id);
    validatePayload(entry.payload);
  }

  return parsed as unknown as BackupBundle;
}

/**
 * Write an imported backup bundle into IndexedDB, replacing any existing
 * vault on this device. Only ever writes ciphertext.
 */
export async function applyBackup(bundle: BackupBundle): Promise<void> {
  const meta: MetaRecord = {
    key: 'main',
    metadata: bundle.metadata,
    updatedAt: bundle.exportedAt,
  };
  const entryRecords: EntryRecord[] = bundle.entries.map((entry) => ({
    id: entry.id,
    payload: entry.payload,
  }));

  await db.transaction('rw', db.meta, db.entries, async () => {
    await db.meta.clear();
    await db.entries.clear();
    await db.meta.put(meta);
    await db.entries.bulkPut(entryRecords);
  });
}

/** Serialize a backup bundle to a downloadable JSON string. */
export function serializeBackup(bundle: BackupBundle): string {
  return JSON.stringify(bundle, null, 2);
}
