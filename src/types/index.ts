/**
 * PSWD Manager core domain types.
 *
 * Every sensitive value lives inside a `VaultEntry`, which is serialized,
 * encrypted with AES-256-GCM, and only ever persisted as ciphertext.
 */

/** Supported vault on-disk format versions. */
export const VAULT_FORMAT_VERSION = 1 as const;
export type VaultFormatVersion = typeof VAULT_FORMAT_VERSION;

/** The KDF actually used. Web Crypto provides PBKDF2, not Argon2id. */
export type KdfName = 'PBKDF2-SHA256';

export interface KdfParameters {
  name: KdfName;
  /** PBKDF2 iteration count. */
  iterations: number;
  /** Random salt, base64 encoded. Generated per vault; never reused. */
  salt: string;
  /** Hash algorithm used by PBKDF2. Always SHA-256. */
  hash: 'SHA-256';
}

/** Authentication tag and ciphertext produced by AES-256-GCM. */
export interface EncryptedPayload {
  /** Format version of this payload. */
  version: number;
  /** 96-bit IV/nonce, base64 encoded. Unique per encryption. */
  iv: string;
  /** AES-256-GCM output (ciphertext with 128-bit tag appended), base64. */
  ciphertext: string;
}

/**
 * Unencrypted vault metadata.
 *
 * This contains no secrets: the salt is not secret, and the wrapped vault
 * key is already AES-GCM ciphertext under the key-encryption key.
 */
export interface VaultMetadata {
  version: VaultFormatVersion;
  /** Random 256-bit vault key wrapped under the key-encryption key. */
  wrappedKey: string;
  /** IV used when wrapping the vault key. */
  wrappedKeyIv: string;
  kdf: KdfParameters;
  createdAt: number;
  updatedAt: number;
}

export interface CustomField {
  id: string;
  label: string;
  value: string;
  /** Sensitive custom fields are masked by default in the UI. */
  sensitive: boolean;
}

export interface BaseEntryFields {
  id: string;
  favorite: boolean;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface LoginEntry extends BaseEntryFields {
  type: 'login';
  title: string;
  username: string;
  email: string;
  password: string;
  url: string;
  notes: string;
  customFields: CustomField[];
}

export interface SecureNoteEntry extends BaseEntryFields {
  type: 'secure_note';
  title: string;
  content: string;
}

export type VaultEntry = LoginEntry | SecureNoteEntry;
export type EntryType = VaultEntry['type'];

export interface ReusedPasswordGroup {
  /** The plaintext password shared by multiple entries (kept in memory only). */
  password: string;
  entries: VaultEntry[];
}

export interface SecurityAuditResult {
  weak: VaultEntry[];
  reused: ReusedPasswordGroup[];
  old: VaultEntry[];
  missing: VaultEntry[];
  strong: VaultEntry[];
  counts: {
    total: number;
    weak: number;
    reusedGroups: number;
    reused: number;
    old: number;
    missing: number;
    strong: number;
  };
}

/** A locked vault session; only ciphertext exists outside this object. */
export interface DecryptedVault {
  /** AES-GCM vault key, kept in memory only while unlocked. */
  key: CryptoKey;
  entries: VaultEntry[];
  metadata: VaultMetadata;
  unlockedAt: number;
}

/** Plaintext export requires explicit, separate, confirmed user intent. */
export interface BackupBundle {
  format: 'pswd-manager-backup';
  app: 'PSWD Manager';
  version: VaultFormatVersion;
  exportedAt: number;
  metadata: VaultMetadata;
  entries: Array<{ id: string; payload: EncryptedPayload }>;
}

export interface Preferences {
  theme: 'dark';
  autoLockMinutes: number;
  privacyMode: boolean;
  blurOnBlur: boolean;
  clipboardClearSeconds: number;
  passwordAgeDays: number;
  sidebarCollapsed: boolean;
  generator: GeneratorPreferences;
}

export interface GeneratorPreferences {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}
