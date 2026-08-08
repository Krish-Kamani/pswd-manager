/**
 * IndexedDB persistence via Dexie.
 *
 * Only ciphertext is ever written here:
 * - `meta` stores the vault metadata (salt, KDF parameters, and the
 *   AES-GCM-wrapped vault key; no plaintext secrets).
 * - `entries` stores one encrypted payload per vault entry.
 *
 * localStorage is never used for vault data.
 */

import Dexie, { type Table } from 'dexie';
import type { EncryptedPayload, VaultMetadata } from '@/types';

export interface MetaRecord {
  key: 'main';
  metadata: VaultMetadata;
  updatedAt: number;
}

export interface EntryRecord {
  id: string;
  payload: EncryptedPayload;
}

export class PswdManagerDB extends Dexie {
  meta!: Table<MetaRecord, string>;
  entries!: Table<EntryRecord, string>;

  constructor(name = 'pswd-manager') {
    super(name);
    this.version(1).stores({
      meta: 'key',
      entries: 'id',
    });
  }
}

/** Shared default instance used by the app. */
export const db = new PswdManagerDB();

/** Create an isolated instance (used by tests with fake-indexeddb). */
export function createDb(): PswdManagerDB {
  return new PswdManagerDB();
}
