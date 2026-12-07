# C66 — Firebase Admin `importUsers()` Type Name + Password-Hash Buffer Conversion

## Domain

**Code AI / Firebase Admin Auth** — Cross-project identity migration.

## Date

2026-08-28

## Incident

While building [codesentry/scripts/sync-live-to-staging.ts](codesentry/scripts/sync-live-to-staging.ts:88) (EPIC-DATA-002 Part 1 — the live-to-staging Auth/Firestore sync tool), two non-obvious type-system traps surfaced:

1. The `importUsers()` payload type is **`UserImportRecord`**, NOT `ImportUserRecord`. The IDE auto-suggests the latter first because of how the export is nested, and a naive import produces:
   ```
   [tsc Error] Module '"firebase-admin/auth"' has no exported member 'ImportUserRecord'.
   ```
2. The `UserRecord` returned by `auth.listUsers()` / `auth.getUser()` exposes `passwordHash` and `passwordSalt` as **base64-encoded `string`s**. The `UserImportRecord.passwordHash` / `passwordSalt` fields, however, expect **`Buffer`**. A direct assignment (`payload.passwordHash = user.passwordHash`) compiles when `passwordHash` is typed `string` but crashes at runtime because the Admin SDK serialises the `Buffer` (not the string). The correct conversion is `Buffer.from(user.passwordHash, "base64")`.

A related pitfall: passing `customClaims: undefined` to `UserImportRecord` throws inside `importUsers()`. The fix is to forward the claims object ONLY when it has at least one own key.

## Root Cause

The firebase-admin `@deprecated` auth namespace re-exports most types under their canonical name (`UserRecord`, `UserImportRecord`, `UserImportOptions`, `UserImportResult`, `HashAlgorithmType`). The naming is grep-discoverable in `node_modules/firebase-admin/lib/auth/index.d.ts` but NOT in the high-level `firebase-admin` barrel, so a new agent assumes the simpler `ImportUserRecord` name (which would be the natural TS spelling).

The `passwordHash` Buffer conversion is documented in `user-import-builder.d.ts` (`passwordHash?: Buffer;`) but the in-memory `UserRecord` shape (`user-record.d.ts`) declares `passwordHash?: string`. The two type layers are not automatically reconciled, so the agent must perform the conversion explicitly.

## The Law (1-Sentence Imperative)

**When exporting Firebase Auth users to another project via `importUsers()`, ALWAYS import `UserImportRecord` (not `ImportUserRecord`), convert any `UserRecord.passwordHash` / `passwordSalt` from base64 string to `Buffer` via `Buffer.from(value, "base64")`, and forward `customClaims` ONLY when the object owns at least one key — undefined claims crash the SDK.**

## The Fix

```ts
import {
  getAuth,
  type Auth,
  type UserRecord,
  type UserImportRecord,
} from "firebase-admin/auth";

function toImportPayload(user: UserRecord): UserImportRecord {
  const payload: UserImportRecord = {
    uid: user.uid,
    email: user.email ?? undefined,
    displayName: user.displayName ?? undefined,
    photoURL: user.photoURL ?? undefined,
    phoneNumber: user.phoneNumber ?? undefined,
    disabled: user.disabled,
    emailVerified: user.emailVerified,
  };

  // passwordHash + passwordSalt are base64 strings on UserRecord; the
  // import payload requires Buffer instances.
  if (typeof user.passwordHash === "string" && user.passwordHash.length > 0) {
    payload.passwordHash = Buffer.from(user.passwordHash, "base64");
    if (typeof user.passwordSalt === "string") {
      payload.passwordSalt = Buffer.from(user.passwordSalt, "base64");
    }
  }

  // Forward customClaims ONLY when populated — passing `undefined` crashes
  // importUsers().
  if (user.customClaims && Object.keys(user.customClaims).length > 0) {
    payload.customClaims = { ...user.customClaims };
  }

  return payload;
}
```

## Diagnostic Pattern

1. Symptom: `tsc` reports `Module '"firebase-admin/auth"' has no exported member 'ImportUserRecord'.`
   → Rename to `UserImportRecord`.
2. Symptom: `importUsers()` succeeds but staging users cannot log in with their old password.
   → Check that `passwordHash` was `Buffer.from(base64String, "base64")`, not the raw string.
3. Symptom: `importUsers()` throws `TypeError: Cannot read properties of undefined (reading 'claims')`.
   → Guard the `customClaims` assignment behind `Object.keys(...).length > 0`.

## Files Affected

- `codesentry/scripts/sync-live-to-staging.ts` — initial canonical surface for the EPIC-DATA-002 sync tool.
- `node_modules/firebase-admin/lib/auth/index.d.ts` — reference surface for the canonical type names.
- `node_modules/firebase-admin/lib/auth/user-import-builder.d.ts` — `passwordHash?: Buffer` contract.
- `node_modules/firebase-admin/lib/auth/user-record.d.ts` — `passwordHash?: string` source shape.
