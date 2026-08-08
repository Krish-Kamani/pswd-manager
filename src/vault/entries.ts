/**
 * Entry factories and in-memory query helpers (search, filter, sort).
 * All of these operate on the decrypted in-memory vault only.
 */

import { randomBytes } from '@/crypto/random';
import { runSecurityAudit } from './audit';
import type {
  CustomField,
  LoginEntry,
  SecureNoteEntry,
  VaultEntry,
} from '@/types';

/** Cryptographically random entry id (128 bits). */
export function generateId(): string {
  return Array.from(randomBytes(16))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export type LoginInput = Pick<
  LoginEntry,
  'title' | 'username' | 'email' | 'password' | 'url' | 'notes'
> & { tags?: string[]; favorite?: boolean; customFields?: CustomField[] };

export function createLoginEntry(input: LoginInput): LoginEntry {
  const now = Date.now();
  return {
    id: generateId(),
    type: 'login',
    title: input.title.trim() || 'Untitled login',
    username: input.username ?? '',
    email: input.email ?? '',
    password: input.password ?? '',
    url: input.url ?? '',
    notes: input.notes ?? '',
    tags: input.tags ?? [],
    favorite: input.favorite ?? false,
    customFields: input.customFields ?? [],
    createdAt: now,
    updatedAt: now,
  };
}

export type NoteInput = Pick<SecureNoteEntry, 'title' | 'content'> & {
  tags?: string[];
  favorite?: boolean;
};

export function createSecureNoteEntry(input: NoteInput): SecureNoteEntry {
  const now = Date.now();
  return {
    id: generateId(),
    type: 'secure_note',
    title: input.title.trim() || 'Untitled note',
    content: input.content ?? '',
    tags: input.tags ?? [],
    favorite: input.favorite ?? false,
    createdAt: now,
    updatedAt: now,
  };
}

/** All text fields searched for a login entry. */
function loginSearchable(entry: Extract<VaultEntry, { type: 'login' }>): string[] {
  return [
    entry.title,
    entry.username,
    entry.email,
    entry.url,
    entry.notes,
    ...entry.tags,
    ...entry.customFields.map((f) => `${f.label} ${f.value}`),
  ];
}

/** Case-insensitive local search across title, username, email, url, tags. */
export function searchEntries(entries: VaultEntry[], query: string): VaultEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  return entries.filter((entry) => {
    const haystack =
      entry.type === 'login'
        ? loginSearchable(entry)
        : [entry.title, entry.content, ...entry.tags];
    return haystack.some((value) => value.toLowerCase().includes(q));
  });
}

export type VaultFilter =
  | 'all'
  | 'logins'
  | 'notes'
  | 'favorites'
  | 'weak'
  | 'reused'
  | 'recentAdded'
  | 'recentUpdated';

/** Filter the unlocked in-memory entries. Audit filters derive from real data. */
export function filterEntries(
  entries: VaultEntry[],
  filter: VaultFilter,
  passwordAgeDays?: number,
): VaultEntry[] {
  switch (filter) {
    case 'all':
      return entries;
    case 'logins':
      return entries.filter((e) => e.type === 'login');
    case 'notes':
      return entries.filter((e) => e.type === 'secure_note');
    case 'favorites':
      return entries.filter((e) => e.favorite);
    case 'weak':
      return runSecurityAudit(entries, passwordAgeDays).weak;
    case 'reused':
      return runSecurityAudit(entries, passwordAgeDays).reused.flatMap((g) => g.entries);
    case 'recentAdded':
      return [...entries].sort((a, b) => b.createdAt - a.createdAt);
    case 'recentUpdated':
      return [...entries].sort((a, b) => b.updatedAt - a.updatedAt);
  }
}

export type VaultSort = 'name' | 'dateAdded' | 'lastUpdated';

export function sortEntries(entries: VaultEntry[], sort: VaultSort): VaultEntry[] {
  const copy = [...entries];
  switch (sort) {
    case 'name':
      return copy.sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
      );
    case 'dateAdded':
      return copy.sort((a, b) => b.createdAt - a.createdAt);
    case 'lastUpdated':
      return copy.sort((a, b) => b.updatedAt - a.updatedAt);
  }
}

/** Extract a display hostname from a url, if any. */
export function hostFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.hostname || null;
  } catch {
    return null;
  }
}

/** True when an entry matches the "recently updated" dashboard rule. */
export function isRecentlyUpdated(entry: VaultEntry, windowMs: number): boolean {
  return Date.now() - entry.updatedAt <= windowMs;
}

/** Keep only the non-sensitive metadata needed for a list row. */
export function entrySummary(entry: VaultEntry) {
  if (entry.type === 'login') {
    return {
      id: entry.id,
      type: entry.type,
      title: entry.title,
      subtitle: entry.username || entry.email,
      url: entry.url,
      favorite: entry.favorite,
      updatedAt: entry.updatedAt,
      createdAt: entry.createdAt,
    };
  }
  return {
    id: entry.id,
    type: entry.type,
    title: entry.title,
    subtitle: '',
    url: '',
    favorite: entry.favorite,
    updatedAt: entry.updatedAt,
    createdAt: entry.createdAt,
  };
}
