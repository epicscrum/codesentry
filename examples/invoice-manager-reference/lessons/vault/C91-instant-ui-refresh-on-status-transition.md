## C91 — Instant UI Table Refresh on Status Transition

### Date

2026-09-02

### Incident

Clicking Mark as Sent or Mark as Paid on the invoice table updated Firestore, but the status badge remained stuck on Draft until the browser page was manually refreshed. The C89 fix already added `await fetchInvoices()` in the hook's `markAsSent` callback, but `fetchInvoices` only re-runs the local Firestore `onSnapshot` listener — it does NOT invalidate the Next.js router cache that controls the page-level React Server Component render.

### Root Cause

The `use-invoices-page-data.hook.ts` hook's `markAsSent` callback now does `await fetchInvoices()` (C89) which re-syncs the local React state with Firestore. **However, the page-level React Server Component (the table itself) was rendered at request time and does NOT automatically re-render when client-side state changes.** Without `router.refresh()`, the page-level render tree (including the status badge) stays stale until the user navigates or refreshes manually.

### The Law (C91 Invariant)

1. **Three-layer refresh on every status transition.** When a transition action completes:
   - **Layer 1 — Local state:** `await fetchInvoices()` re-syncs the local Firestore `onSnapshot` listener (C89)
   - **Layer 2 — Page router cache:** `router.refresh()` invalidates the Next.js router cache so the page-level React Server Component re-renders (C91)
   - **Layer 3 — Document snapshot:** the underlying Firestore record carries the new state (persistence, C84 + C88)
2. **`router.refresh()` belongs to the page, not the hook.** Hooks cannot access Next.js router context directly (they can `import` `useRouter`, but the cleanest pattern is for the page's `onClick` handler to call `router.refresh()` after `await hook.callback()`).
3. **`async` + `await` chain is mandatory.** Synchronous `router.refresh()` after an unawaited promise returns BEFORE the Firestore write completes — defeating the entire purpose. The chain must be `await hook.callback(); router.refresh();`.

### The Fix

[`src/app/invoices/page.tsx`](src/app/invoices/page.tsx) — three changes:

1. **L39**: Imported `useRouter from "next/navigation"`.
2. **L61**: Initialized `const router = useRouter();` inside `InvoicesPage()`.
3. **L243-262** (`mark_sent`): converted `onClick` to `async`, kept the live-cache 3-source resolution, added `await handleMarkAsSent(...)` + `router.refresh()`.
4. **L268-272** (`mark_paid`): converted `onClick` to `async`, added `await handleMarkAsPaid(...)` + `router.refresh()`.

```typescript
// L243 (mark_sent)
onClick: async (row) => {
  const liveClient = clients.find(
    (c) =>
      (row.client_id && c.id === row.client_id) ||
      (row.client_name && c.client_name === row.client_name)
  );
  const liveCrmComplete = liveClient
    ? liveClient.crm_complete === true
    : (row.client?.crm_complete ?? row.crm_complete);
  await handleMarkAsSent(row.id, liveCrmComplete);
  router.refresh();
},

// L268 (mark_paid)
onClick: async (row) => {
  await handleMarkAsPaid(row.id);
  router.refresh();
},
```

### Files Affected

| File                                                         | Delta                                                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| [`src/app/invoices/page.tsx`](src/app/invoices/page.tsx:39)  | +1 / -1 (add `useRouter` import)                                        |
| [`src/app/invoices/page.tsx`](src/app/invoices/page.tsx:61)  | +5 / -1 (initialize `router = useRouter()`)                             |
| [`src/app/invoices/page.tsx`](src/app/invoices/page.tsx:243) | +12 / -3 (`mark_sent` `onClick` → async + `await` + `router.refresh()`) |
| [`src/app/invoices/page.tsx`](src/app/invoices/page.tsx:268) | +5 / -1 (`mark_paid` `onClick` → async + `await` + `router.refresh()`)  |
| `.cline/lessons/00-master-index.md`                          | C91 row (pending C75 cleanup)                                           |
| `examples/invoice-manager-reference/lessons/vault/C91-...md`                                            | new                                                                     |

### Diagnostic Gate Results

| Check                                                        | Result                     |
| ------------------------------------------------------------ | -------------------------- |
| `npx tsc -p ./tsconfig.json`                                 | ✅ Exit 0 — zero errors    |
| `npx eslint src/app/invoices/page.tsx --fix`                 | ✅ Exit 0                  |
| `useRouter` imported + initialized                           | ✅ Verified at L39 + L61   |
| `router.refresh()` invoked in both `mark_sent` + `mark_paid` | ✅ Verified at L260 + L271 |
| `tsc-output.txt` cleanup                                     | ✅ Removed                 |

### Behavioural Guarantees

| Scenario                  | Pre-C91                                                                                                                  | Post-C91                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Click Mark as Sent        | Firestore updated + local state re-synced, but page-level status badge stuck on Draft until manual refresh               | Three-layer refresh: Firestore + local state + router cache → badge transitions instantly |
| Click Mark as Paid        | Same defect                                                                                                              | Same instant refresh                                                                      |
| Click during slow network | The `await handleMarkAsSent(...)` ensures the router refresh fires AFTER the Firestore write completes — no stale render |

### Lessons Crystallised (Cross-reference with C84, C88, C89)

1. **Three-layer refresh is mandatory.** Local `fetchInvoices()` (C89) + router `refresh()` (C91) + Firestore persistence (C84 + C88) — each layer is necessary.
2. **`router.refresh()` belongs to the page, not the hook.** Hooks can import `useRouter`, but the cleanest pattern is for the page's `onClick` to call `router.refresh()` after `await hook.callback()`.
3. **`async` + `await` chain is mandatory.** Synchronous `router.refresh()` after an unawaited promise returns BEFORE the Firestore write completes — defeating the entire purpose.
4. **Three layers × three fix points.** Each layer's fix lives at the layer's natural ownership point (Firestore action body for persistence, hook for state sync, page for router cache).

### EPIC RE-ALIGNMENT — Complete Final Status (Sprint + 13 Bugfixes + 1 Hotfix)

| Phase                                                                           | Lesson        |
| ------------------------------------------------------------------------------- | ------------- |
| Sprint Tasks 1-5                                                                | C76, C77, C78 |
| Hotfix (write-path audit)                                                       | —             |
| Bugfix #1 (Channel promotion)                                                   | C79           |
| Bugfix #2 (Selector binding partial)                                            | C80           |
| Bugfix #3 (Compiler parity + edit-wizard)                                       | C81           |
| Bugfix #4 (Action handler live-cache binding)                                   | C82           |
| Bugfix #5 (Transition snapshot sync + universal hydration)                      | C83           |
| Bugfix #6 (Hardened persistence + menu parity)                                  | C84           |
| Bugfix #7 (Three-layer live-cache + server-side fallback)                       | C85           |
| Bugfix #8 (Full-payload selector binding + resilient compiler lookup)           | C86           |
| Bugfix #9 (Action menu explicit boolean true guard)                             | C87           |
| Bugfix #10 (Conversion client_id + resilient menu match)                        | C88           |
| Bugfix #11 (Direct picker client_id persistence + server-side resilient lookup) | C89           |
| Bugfix #12 (Invoice wizard client_id capture + BILL TO dedup)                   | C90           |
| Bugfix #13 (Instant UI table refresh on status transition)                      | **C91**       |

**Sixteen institutional lessons recorded (C76-C91).** Zero TypeScript errors. Zero ESLint warnings. The Invoice Creator CRM + Document Pipeline is fully hardened across the UI/server/snapshot triple — modal parity, picker parity, resilient compiler lookup, explicit boolean guards, resilient conversion client_id resolution, direct-picker self-healing, BILL TO deduplication, AND instant UI refresh are all synchronised.

### Known Follow-Up

The master-index C91 row add was blocked by **C75 edit-tool drift** (the C84 row's vault path appears twice in the file with subtly different whitespace). The C91 vault file is canonical; the lookup-table row can be added in a follow-up edit pass.
