# C61 — Firebase Admin `getAuth` lives in `firebase-admin/auth`, NOT `firebase-admin/firestore`

## Date

2026-08-26

## Incident

Building [`codesentry/scripts/provision-super-admin.ts`](codesentry/scripts/provision-super-admin.ts:1) for EPIC-AUTH-001 Part 2, the initial import grouped `getAuth` + `Auth` with the Firestore imports:

```typescript
import {
  getFirestore,
  getAuth,
  type Firestore,
  type Auth,
} from "firebase-admin/firestore";
```

TypeScript immediately surfaced:

```
TS2305: Module '"firebase-admin/firestore"' has no exported member 'getAuth'.
TS2305: Module '"firebase-admin/firestore"' has no exported member 'Auth'.
```

The CLI is a standalone Node ESM script (per C27 — it lives under `codesentry/scripts/` with its own `tsconfig.json`), so a type-only wrong import breaks the build before the script can even start.

## Root Cause

`firebase-admin` is a multi-package SDK. Auth functions live in the dedicated `firebase-admin/auth` subpath (`getAuth`, `createUser`, `setCustomUserClaims`, etc.); Firestore functions live in `firebase-admin/firestore` (`getFirestore`, `FieldValue`, etc.). The split is by domain — co-importing is a frequent mistake when a script touches BOTH Auth and Firestore.

## The Law

A Node script that uses BOTH Firebase Auth AND Firestore MUST import them from their dedicated subpaths:

```typescript
import { initializeApp, cert, getApps } from "firebase-admin/app";
import {
  getFirestore,
  type Firestore,
  type WriteBatch,
} from "firebase-admin/firestore";
import { getAuth, type Auth } from "firebase-admin/auth"; // <-- NOT from firestore
```

Never import `getAuth` from `firebase-admin/firestore` — TS2305 will fire immediately.

## The Fix

Move the Auth imports to their dedicated subpath:

```typescript
// � BROKEN — getAuth does not live here.
import { getFirestore, getAuth } from "firebase-admin/firestore";

// ✅ CANONICAL — each domain from its own subpath.
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
```

## Files Affected

- `codesentry/scripts/provision-super-admin.ts` — corrected import lines.
