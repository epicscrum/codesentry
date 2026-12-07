# C67 — Firebase Admin `importUsers()` Requires `UserImportOptions` When Any Payload Has a `passwordHash`

## Domain

**Code AI / Firebase Admin Auth** — Identity import correctness.

## Date

2026-08-28

## Incident

While hardening [codesentry/scripts/sync-live-to-staging.ts](codesentry/scripts/sync-live-to-staging.ts) (EPIC-DATA-002 Part 3) for a live `--commit --sync-auth` run, the script would have thrown:

```
Error: UserImportOptions are required when importing users with passwords.
```

at the first `stagingAuth.importUsers(payloads)` call where `payloads` contained a `UserImportRecord` carrying `passwordHash`. The original Part-1 implementation called `importUsers(payloads)` with no second argument.

Five of the five live `invoice-manager-66698` users carry `password` + `claims` (smoke-tested via `--sync-auth` dry-run on 2026-08-28) — every payload batch would have hit the trap.

## Root Cause

The Firebase Admin SDK's [`UserImportBuilder.populateOptions()`](https://github.com/firebase/firebase-admin-node/blob/master/src/auth/user-import-builder.ts) inspects the payload array for any `passwordHash`; when present, it demands a `UserImportOptions` second argument. The error fires at the SDK boundary, **not** at TypeScript compile time — the `UserImportOptions` parameter is optional in the `.d.ts`, but the runtime requires it whenever any payload has a hash.

The trap is that:

1. The TypeScript signature marks the parameter optional: `importUsers(users: UserImportRecord[], options?: UserImportOptions): Promise<UserImportResult>;`
2. The runtime contract is "required when any user has a hash".
3. The diagnostic pattern is only visible by reading `node_modules/firebase-admin/lib/auth/user-import-builder.d.ts` and tracing the `populateOptions` validation.

## The Law (1-Sentence Imperative)

**Whenever `importUsers()` is called with a payload array where ANY element may carry `passwordHash`, ALWAYS pass a `UserImportOptions` second argument — for the Firebase-managed default SCRYPT algorithm, use the documented empty-key / empty-salt-separator / rounds=8 / memoryCost=14 baseline; for non-default algorithms, source `key`/`saltSeparator`/`rounds` from the project's gcloud signer-key configuration.**

## The Fix

Add a `buildUserImportOptions(algorithm: HashAlgorithmType)` factory that covers every algorithm in the SDK's `HashAlgorithmType` union. Centralise the per-algorithm field requirements (key, saltSeparator, rounds, memoryCost, parallelization, blockSize, derivedKeyLength) so the call site stays a single line. For the Firebase-managed default SCRYPT project:

```ts
function buildUserImportOptions(
  algorithm: HashAlgorithmType
): UserImportOptions {
  switch (algorithm) {
    case "SCRYPT":
      return {
        hash: {
          algorithm: "SCRYPT",
          key: readBase64Buffer("LIVE_FIREBASE_AUTH_HASH_KEY"),
          saltSeparator: readBase64Buffer(
            "LIVE_FIREBASE_AUTH_HASH_SALT_SEPARATOR"
          ),
          rounds: readRounds("LIVE_FIREBASE_AUTH_HASH_ROUNDS", 8),
          memoryCost: readRounds("LIVE_FIREBASE_AUTH_HASH_MEMORY_COST", 14),
        },
      };
    // ... STANDARD_SCRYPT / HMAC_* / MD5 / SHA* / PBKDF* / BCRYPT cases ...
  }
}

// CALL SITE — the canonical pattern: hoist `importOptions` to a `const`
// immediately above the batch loop and pass it EXPLICITLY to every
// `importUsers()` invocation. NEVER rely on `options.hashOptions ?? undefined`
// or any other conditionally-undefined path — the runtime will throw at the
// first batch that contains a hash-bearing user.
//
//   const importOptions: UserImportOptions = options.hashOptions
//     ? options.hashOptions
//     : {
//         hash: {
//           algorithm: "SCRYPT",
//           key: Buffer.from(""),
//           saltSeparator: Buffer.from(""),
//           rounds: 8,
//           memoryCost: 14,
//         },
//       };
//
//   for (let start = 0; start < liveUsers.length; start += AUTH_BATCH_LIMIT) {
//     const slice = liveUsers.slice(start, start + AUTH_BATCH_LIMIT);
//     const userBatch = slice.map(toImportPayload);
//     const imported = await stagingAuth.importUsers(userBatch, importOptions);
//     // ...
//   }
```

For the Firebase-managed SCRYPT defaults to work, the source project must have been created on the Firebase-managed key path (legacy 2018–2020 projects OR projects that have never rotated their signer key). Modern projects with a custom signer key must supply:

```
LIVE_FIREBASE_AUTH_HASH_KEY=<base64 of signerKey>
LIVE_FIREBASE_AUTH_HASH_SALT_SEPARATOR=<base64 of saltSeparator>
```

in `.env.local`. Retrieve the source values via `gcloud firebase auth` or the Firebase console's "Password hash parameters" panel.

## Diagnostic Pattern

1. Symptom: `Error: UserImportOptions are required when importing users with passwords.` thrown by `importUsers()`.
2. Examine the payload array: at least one `UserImportRecord` carries `passwordHash: Buffer` (the conversion from base64 string is C66).
3. Options to fix:
   - (a) Pass `UserImportOptions` as the second argument (recommended — preserves password).
   - (b) Strip `passwordHash` / `passwordSalt` from every payload before import (user will be created but must reset password on first login).
4. NEVER assume the SDK will auto-detect the algorithm from the hash bytes — `passwordHash` is opaque to the runtime without the explicit options.

## Files Affected

- `codesentry/scripts/sync-live-to-staging.ts` — added `buildUserImportOptions()`, `--hash-algorithm=<name>` CLI flag, `HASH_ALGORITHMS` constant, `readBase64Buffer`/`readRounds` env helpers.
- `node_modules/firebase-admin/lib/auth/user-import-builder.d.ts` — canonical type surface for `HashAlgorithmType` union + `UserImportOptions` shape.
- `node_modules/firebase-admin/lib/auth/base-auth.d.ts` — `importUsers(users, options?)` signature (TypeScript marks options optional; runtime marks it conditionally required).
- `docs/EPIC-DATA-002-COLLECTION-AUDIT.md` — should be cross-linked from the EPIC-DATA-003 live-alignment plan (§4 of the audit).

## Related Lessons

- **C66** — `UserImportRecord` type name + base64→Buffer password-hash conversion. Both C66 and C67 fire on the same payload array; if either is wrong, the import batch fails before reaching the staging project.
- **C41** — After a successful import, force a `getIdToken(true)` refresh on the client side so the new `customClaims` propagate. Out of scope for the script but mandatory for the QA validation phase.
