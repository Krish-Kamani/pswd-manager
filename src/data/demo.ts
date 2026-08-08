/**
 * Demo mode seed data.
 *
 * All credentials here are completely fictional and are clearly marked as
 * such in the UI. No real credentials ever belong in this repository.
 */

import { createLoginEntry, createSecureNoteEntry } from '@/vault/entries';
import type { VaultEntry } from '@/types';

/** The master password used by demo mode (displayed to the user). */
export const DEMO_MASTER_PASSWORD = 'demo1234';

export function buildDemoEntries(): VaultEntry[] {
  const now = Date.now();
  const day = 86_400_000;

  const entries: VaultEntry[] = [
    createLoginEntry({
      title: 'Demo Account',
      username: 'demo@example.com',
      email: 'demo@example.com',
      password: 'Tr0ub4dor&3-Demo',
      url: 'https://example.com',
      notes: 'Fictional demo account. Do not use for real credentials.',
      tags: ['demo'],
      favorite: true,
    }),
    createLoginEntry({
      title: 'Staging Server',
      username: 'demo-admin',
      email: 'ops@example.com',
      password: 'aR6!kQ9$vL2#mP8@zD4',
      url: 'https://staging.example.internal',
      notes: 'Fictional infrastructure login for demo purposes.',
      tags: ['demo', 'work'],
    }),
    createLoginEntry({
      title: 'Developer Forum',
      username: 'demo_user',
      email: 'demo@example.com',
      password: '123456',
      url: 'https://forum.example.com',
      notes: 'Shows a weak password finding in the demo audit.',
      tags: ['demo'],
    }),
    createLoginEntry({
      title: 'Shared Analytics',
      username: 'analytics',
      email: 'demo@example.com',
      password: 'Summer2024!',
      url: 'https://analytics.example.com',
      notes: 'Shares its password with "Team Wiki" to show a reused password finding.',
      tags: ['demo'],
    }),
    createLoginEntry({
      title: 'Team Wiki',
      username: 'wiki-writer',
      email: 'demo@example.com',
      password: 'Summer2024!',
      url: 'https://wiki.example.com',
      notes: 'Shares its password with "Shared Analytics" to show a reused password finding.',
      tags: ['demo'],
    }),
    createLoginEntry({
      title: 'Old Admin Panel',
      username: 'admin',
      email: 'demo@example.com',
      password: 'Admin#2023-xQ',
      url: 'https://admin-legacy.example.com',
      notes: 'Shows an old password finding in the demo audit.',
      tags: ['demo', 'legacy'],
    }),
  ];

  // Backdate some entries so the dashboard shows realistic recency.
  const backdate = <T extends VaultEntry>(entry: T, updatedAt: number): T => ({
    ...entry,
    updatedAt,
  });
  entries[2] = backdate(entries[2]!, now - 400 * day);
  entries[3] = backdate(entries[3]!, now - 30 * day);
  entries[5] = backdate(entries[5]!, now - 300 * day);

  entries.push(
    createSecureNoteEntry({
      title: 'Recovery Instructions',
      content: 'Fictional note: demo recovery codes live only in this demo vault.',
      tags: ['demo'],
      favorite: true,
    }),
    createSecureNoteEntry({
      title: 'Wi-Fi Details',
      content: 'Fictional network details for the demo office.',
      tags: ['demo'],
    }),
  );

  return entries;
}
