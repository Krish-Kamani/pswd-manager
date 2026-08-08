# PSWD Manager Security

PSWD Manager is a local-first, end-to-end encrypted password manager. This
document describes exactly what the app does, what it protects against, and
what it does **not** protect against. PSWD Manager makes no claim of being
"unhackable" or "military grade". Please read the threat model below and have
the code independently audited before using it for real-world sensitive data.

## Architecture at a glance

```
Master password (never stored, never logged)
   -> PBKDF2-HMAC-SHA-256 (600,000 iterations, random 32-byte salt)
   -> Key-encryption key (KEK), exists in memory only while deriving
   -> AES-256-GCM wraps the random 256-bit vault key
   -> Wrapped vault key + salt persisted in IndexedDB (not secret)
   -> Vault key (non-extractable CryptoKey, memory only while unlocked)
   -> AES-256-GCM encrypts every entry individually (fresh IV each time)
```

- Every encryption draws a fresh 96-bit IV from `crypto.getRandomValues`.
  IVs are never reused with the same key. With a 96-bit IV, GCM's safety
  bound (~2^32 encryptions under one key) is far beyond the lifetime of any
  single vault; entries are also re-encrypted under a fresh payload on every
  save, so ciphertext is not stable across edits.
- The vault key is created as a **non-extractable** `CryptoKey`. Raw key
  bytes are zeroed immediately after import (`Uint8Array.fill(0)`).
- The master password is never persisted, logged, or transmitted. There is
  no password reset path that bypasses encryption. Forgetting the master
  password means the vault cannot be opened, by design.

## Storage

| Location   | Contents                                                                 |
| ---------- | ------------------------------------------------------------------------ |
| IndexedDB  | Vault metadata (salt, KDF params, wrapped vault key) + ciphertext only. No plaintext secrets ever. |
| localStorage | Harmless UI preferences only: theme, sidebar state, auto-lock, privacy mode, generator options, password-age threshold. Never credentials or vault data. |

Backups use the same on-device encrypted format: a JSON bundle containing
metadata and per-entry ciphertext. Export requires re-entering the master
password as a confirmation gate. Import validates the file structure
strictly before writing anything, and never writes plaintext.

## Cryptography choices (honest disclosure)

| Component  | Chosen primitive | Why / notes |
| ---------- | ---------------- | ----------- |
| Data encryption | **AES-256-GCM** | Authenticated encryption: tampering is detected, not silently decrypted. 256-bit key. |
| Key derivation | **PBKDF2-HMAC-SHA-256, 600,000 iterations** | This is **not Argon2id**. Web Crypto does not expose Argon2id, so PSWD Manager deliberately uses the documented PBKDF2 fallback rather than claiming Argon2id support or shipping a third-party WASM implementation. 600k iterations is a high PBKDF2 count, but PBKDF2 is memory-light: a determined attacker with GPUs can parallelize it more cheaply than a memory-hard KDF such as Argon2id or scrypt. If you need the strongest possible KDF, use a tool that ships Argon2id (e.g. KeePassXC, 1Password) and treat PSWD Manager's PBKDF2 as a weaker default. |
| Randomness | `crypto.getRandomValues` everywhere | `Math.random()` is never used for anything security-sensitive. The password generator uses rejection sampling to avoid modulo bias. |
| Key storage | Non-extractable `CryptoKey` | Raw key bytes are zeroed after import; the key is not extractable from the Web Crypto layer. |

## What the app does protect against

- **Local disk theft / casual device access.** Without the master password,
  an attacker sees only random ciphertext and non-secret metadata.
- **Backup interception.** Exported backups contain no plaintext; they can
  only be opened with the master password.
- **Snooping on your clipboard.** Sensitive values are copied only on
  explicit action, the clipboard is cleared after a configurable delay, and
  privacy mode can blur sensitive fields when the window loses focus.
- **Shoulder surfing.** Privacy mode hides secret values behind masks by
  default; reveal is per-field and temporary.
- **Credential-stuffing reuse.** The built-in audit flags weak, reused, old,
  and missing passwords locally.
- **Simple tampering.** GCM authentication and strict import validation
  surface corruption as generic failures rather than silently accepting it.

## What the app does NOT protect against (threat model)

- **Compromised browser/OS.** A keylogger, screen recorder, malware, or a
  compromised browser extension can observe the master password and the
  decrypted vault while it is unlocked. PSWD Manager cannot defend against
  this; no local-first app can.
- **Memory scraping while unlocked.** Decrypted entries exist in memory for
  the duration of an unlocked session (and keys are plaintext in the Web
  Crypto layer's memory). Physical access to a running, unlocked session is
  game over, same as any password manager.
- **Dependency supply-chain attacks.** PSWD Manager vendors a minimal
  dependency set (React, Vite, Dexie, Framer Motion, lucide-react), but any
  npm dependency could in principle be compromised. Pin versions and audit
  the lockfile (`npm audit`) before production use.
- **XSS within the app.** The UI renders user-provided values as text, and
  there is no backend, but a future regression or injected dependency could
  exfiltrate an unlocked vault. The static security gate
  (`npm run lint:security`) and the invariant test suite are designed to
  catch network calls, logging, and insecure randomness if they ever appear.
- **Brute force on a weak master password.** PBKDF2-600k is slow, but a
  short, guessable master password can still be cracked. Use a long random
  master password. Because the KDF is not memory-hard (see above), this
  risk is higher than with Argon2id-based tools.
- **Physical access with an unlocked session**, or a hardware keylogger
  during unlock.

## Operational guidance

- Use a master password of at least 12-16 random characters. PSWD Manager
  enforces a hard minimum of 8, but 8 is not recommended.
- Set auto-lock to a short interval (1-5 minutes) if the device is shared.
- Do not export backups to untrusted media; encrypt the backup file itself
  if it must travel.
- Keep the app and its dependencies updated, and re-run
  `npm run lint:security` and `npm test` before each release.

## Verification checklist

Anyone auditing this repository should check, at minimum:

1. `src/crypto/` — KDF parameters, IV handling, GCM usage, zeroing of raw
   key bytes, absence of `Math.random`.
2. `src/database/db.ts` — only ciphertext and non-secret metadata are
   persisted; `localStorage` is never used for vault data.
3. `src/vault/` — unlock failure paths return one generic error; backup
   import validates structure and never writes plaintext.
4. `src/security/` — clipboard clearing and blur behavior.
5. `tests/` — the invariant suite (no network, no logging, no insecure
   randomness) and the crypto round-trip / tamper tests.

The test suite (`npm test`) runs 80+ tests covering crypto round-trips,
tamper detection, IV/salt uniqueness, vault CRUD, import/export failure
paths, generator correctness, and the storage/network/logging invariants.
