# Changelog

All notable changes to `@epicscrum/codesentry` are documented in this file.

## [3.2.0] - 2026-12-19

### Added (`EPIC-CS-006` — Phase 4 Two-Layer Security Gate)
- **Attack-surface manifest emitter** (`codesentry/src/core/attack-surface.mjs`): emits `attack-surface-manifest.json` with `api_routes`, `server_actions`, `webhooks`, `crons`, `firestore_rules_matches`, `storage_rules_matches`, `crypto_and_secrets`, and `signed_urls`.
- **CLI flags:** `--manifest` and `--manifest-path=<file>` on `codesentry scan`.
- **18 static security gate rules** (`codesentry/rules/security/security-gate.mjs`):
  - **P0 blocker:** `use-server-export-auth-required`.
  - **P1 blockers / CI / rules lints:** `no-hardcoded-secret-or-cron-fallback`, `apphosting-secret-parity`, `no-embed-secret-for-admin-auth`, `firestore-issued-doc-status-guard`, `storage-rules/write-with-request-resource`.
  - **P2 rules lints / checks:** `storage-rules/missing-size-gt-zero`, `webhooks/billing-replay-guard`, `webhooks/strict-subaccount-check`, `firestore/doc-id-from-external`, `cron/missing-atomic-claim`, `public-serializer/denylist-block`, `cookie-maxage-seconds`, `cookie-delete-matches-path`, `multipart-magic-byte-sniff`, `no-raw-error-in-http-response`, `cors-no-wildcard-with-credentials`, `firebase-verifyidtoken-check-revoked`.
- **Public API exports:** `buildAttackSurfaceManifest`, `writeAttackSurfaceManifest`, `parseRulesMatches` from `@epicscrum/codesentry`.
- **Tests:** `codesentry/tests/security-gate.test.mjs` covering all 18 rules, manifest generation, and CLI parsing (23/23 passing; 40 loaded rules, 0 drift).

## [3.1.0]
- Added `pom_scope_bypass`, `popia_pii_log`, and shared suite skills.
