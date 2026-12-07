# C1 — Server-Only Imports Must Never Cross the `"use client"` Boundary

## Domain

**Code AI / Next.js Architecture** — Server/client boundary discipline.

## Date

2026-07-29

## Incident

Next.js 15.5.19 build abort:

```
Module not found: Can't resolve 'net'
  ./node_modules/agent-base/dist/index.js:30:1
  ...
Import trace:
  ./node_modules/firebase-admin/...
  ./src/lib/utils.server.ts
  ./src/app/credit-notes/create/page.tsx
```

## Root Cause

A `"use client"` page imported `serializeData` from [`src/lib/utils.server.ts`](src/lib/utils.server.ts:1). The file is server-only because it transitively pulls in `firebase-admin/firestore`, which imports `google-auth-library → gaxios → https-proxy-agent → agent-base`, and `agent-base` calls `require("net")` — a Node.js built-in the browser runtime cannot resolve. Webpack must still _resolve_ the import graph before it can enforce the rule.

## The Law (1-Sentence Imperative)

**Never import any file from `src/lib/*.server.ts` (or anything that transitively imports `firebase-admin`) into a `"use client"` file — Webpack's resolution step will crash on `require("net")` even if the import is unused.**

## The Fix

```ts
// Before
import { serializeData } from "@/lib/utils.server";
const hydrated = { ...serializeData(raw), ...overrides };

// After
const hydrated = {
  ...(raw as unknown as Partial<HydratedShape>),
  ...overrides,
};
```

## Files Affected

- `src/app/credit-notes/create/page.tsx` — import removed, cast tightened.
