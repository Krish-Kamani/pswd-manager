/**
 * Shared test helpers for vault and backup tests.
 */

import { db } from '@/database/db';

/**
 * Wipe and recreate the shared IndexedDB instance so each test starts from a
 * clean, vault-less state (mirrors the app's factory-reset behavior).
 */
export async function resetVaultDb(): Promise<void> {
  try {
    await db.delete();
  } catch {
    // Database may not exist yet; nothing to delete.
  }
  await db.open();
}

/** A deterministic login entry used across tests. */
export function sampleLogin(overrides: Partial<{ id: string; password: string }> = {}) {
  const id = overrides.id ?? 'entry-login-1';
  return {
    id,
    type: 'login' as const,
    title: 'GitHub',
    username: 'krish',
    email: 'krish@example.com',
    password: overrides.password ?? 'sup3r-Secret-Pass!',
    url: 'https://github.com',
    notes: 'work account',
    tags: ['dev'],
    favorite: false,
    customFields: [
      { id: 'cf-1', label: 'PIN', value: '4821', sensitive: true },
    ],
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
  };
}

export function sampleNote() {
  return {
    id: 'entry-note-1',
    type: 'secure_note' as const,
    title: 'Recovery codes',
    content: 'first: abcde, second: fghij',
    tags: ['backup'],
    favorite: true,
    createdAt: 1_700_000_000_100,
    updatedAt: 1_700_000_000_100,
  };
}
