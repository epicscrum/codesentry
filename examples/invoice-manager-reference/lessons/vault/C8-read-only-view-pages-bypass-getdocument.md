# C8 — Read-Only View Pages Must Bypass `getDocument` (Server-Only Path) and Use the Client Firestore SDK Directly

## Domain

**Code AI / Client-Server Boundary** — Read-only view path.

## Date

2026-07-30

## Incident

After migrating `src/app/invoices/view/[id]/page.tsx` and `src/app/credit-notes/view/[id]/page.tsx` to the client-component view pattern, the browser build failed with:

```
Module not found: Can't resolve 'net'
./node_modules/agent-base/dist/index.js:30:1
Import trace:
./src/lib/data/documents.ts ← imports adminDb (firebase-admin)
./src/app/invoices/view/[id]/page.tsx ← imports getDocument from src/lib/data/documents.ts
```

## Root Cause

`src/lib/data/documents.ts` re-exports `getDocument` which depends on `adminDb` from `@/lib/firebase/admin`. `firebase-admin` transitively pulls in `agent-base` → `require("net")`.

## The Law (1-Sentence Imperative)

**"Client-safe" view pages MUST NOT transitively import anything from `@/lib/firebase/admin` — use the client Firestore SDK directly via `firebase/firestore` (`doc`, `getDoc`) against the singleton `firestore` client exported from `@/lib/firebase/client`.**

## The Fix

```diff
- import { getDocument } from "@/lib/data/documents";
+ import { firestore } from "@/lib/firebase/client";
+ import { doc, getDoc } from "firebase/firestore";
  ...
- const found = await getDocument<Invoice>(id, "invoices");
+ const snap = await getDoc(doc(firestore, "invoices", id));
+ const found: Invoice | null = snap.exists()
+   ? ({ id: snap.id, ...snap.data() } as Invoice)
+   : null;
```

## Files Affected

- `src/app/invoices/view/[id]/page.tsx` — swapped `getDocument` for direct `firebase/firestore` calls.
- `src/app/credit-notes/view/[id]/page.tsx` — same swap applied.
