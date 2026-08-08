# KrishVault

A local-first, end-to-end encrypted password manager for Krish Kamani.

KrishVault stores your logins, secure notes, and generated passwords in an
encrypted vault that lives **only on your device**. There is no backend, no
account, no telemetry, and no cloud sync. Nothing you type ever leaves this
machine.

> **Before using this for real sensitive data:** please read
> [`SECURITY.md`](SECURITY.md) and have the code independently audited.
> This is an open, honest project, not a "military-grade" product. In
> particular, key derivation uses PBKDF2 (not Argon2id), which is disclosed
> and explained in the security document.

## Features

- **End-to-end encryption, local only.** AES-256-GCM for all entries; the
  vault key is wrapped by a key derived from your master password with
  PBKDF2-HMAC-SHA-256 (600,000 iterations). See `SECURITY.md`.
- **Full vault UI.** Create, edit, search, sort, filter, and favorite
  logins and secure notes; custom fields with masked sensitive values.
- **Built-in password generator.** CSPRNG-backed with rejection sampling,
  per-character-class guarantees, and an ambiguous-character filter.
- **Security audit.** Flags weak, reused, old, and missing passwords
  locally, with a summary dashboard and quick-fix navigation.
- **Privacy features.** Masked secret fields, reveal-on-demand, clipboard
  auto-clear, blur-on-blur, and an optional privacy mode.
- **Auto-lock.** Lock after Never / 1 / 5 / 15 / 30 / 60 minutes of
  inactivity, or manually from the sidebar or mobile drawer.
- **Encrypted backup.** Export a ciphertext-only backup (gated behind a
  master-password re-entry) and import it on another device. No plaintext
  ever leaves the vault.
- **Demo mode.** Explore the app with fictional data (`demo1234`) so you can
  evaluate it before committing your real credentials.
- **Fully offline.** The production bundle makes zero network requests.
- **Responsive and accessible.** Works from 360px phones to 1440px+
  desktops, with ARIA labels, keyboard support, focus management, and
  `prefers-reduced-motion` respected.

## Security posture (short version)

- Master password is never stored, logged, or sent anywhere. There is no
  password reset path.
- IndexedDB stores only ciphertext and non-secret metadata. `localStorage`
  holds only harmless UI preferences.
- Unlock failures are deliberately generic ("wrong password or corrupt
  vault") and are rate-limited after repeated attempts.
- No network calls, no console logging, and no `Math.random()` for anything
  security-sensitive. These are enforced by tests and a static gate.

See [`SECURITY.md`](SECURITY.md) for the full, honest threat model and
verification checklist.

## Getting started

```bash
npm install
npm run dev        # start the Vite dev server
npm run build      # typecheck + production build (dist/)
npm run preview    # preview the production build
npm test           # run the Vitest suite (80+ tests)
npm run typecheck  # tsc -b --noEmit
npm run lint:security  # static security gate over src/
```

### First run

1. Open the app and choose **Create a new vault**.
2. Set a master password. KrishVault enforces a minimum of 8 characters;
   use 12-16+ random characters for real use.
3. Start adding logins and notes, or try **Explore with demo data** first
   (password `demo1234`, all fictional).

## Project structure

```
src/
  components/   UI primitives, layout shell, entry rows, secret fields
  crypto/       AES-GCM cipher, PBKDF2 KDF, CSPRNG, password generator, strength
  database/     Dexie/IndexedDB schema (ciphertext only)
  hooks/        vault context, auto-lock, clipboard, privacy mode, toasts, prefs
  pages/        dashboard, vault list, entry detail/form, audit, generator,
                import/export, settings, first-launch, unlock
  security/     clipboard handling
  types/        core domain types
  utils/        time helpers
  vault/        vault service, encrypted backup, entry helpers, audit logic
tests/          crypto, vault CRUD, backup, entries/audit, security invariants
scripts/        icon check + static security gate
```

## License

MIT. See [LICENSE](LICENSE).
