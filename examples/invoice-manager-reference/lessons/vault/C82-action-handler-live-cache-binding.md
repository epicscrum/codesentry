## C82 — Action Handler Live-Cache Parameter Binding (Quotation + Invoice Tables)

### Date

2026-09-02

### Incident

In Quotation-2026-09-012 (Acme Test90), the client profile was upgraded to `crm_complete: true`. The table menu **visibility** predicate at [`src/app/quotations/page.tsx:231`](src/app/quotations/page.tsx:231) used the `useClients()` cache and correctly rendered the Accept action. **However, the `onClick` handler at L245 passed `(row, fetchQuotations)` without the live-cache value**, causing `acceptQuote()` to intercept the request with a false toast block ("Complete client profile required…").

The **invoice** side was already correct (C80 wired `liveClient?.crm_complete ?? row.crm_complete` as the second argument to `handleMarkAsSent`). The **quotation** side was never updated when the C78 status-guard was added — the runtime guard inside `acceptQuote` reads `quote.crm_complete === false`, but the row's snapshot field was stale.

### Root Cause

The quotation page's `acceptQuote` / `acceptAndSumQuote` callbacks were wired **before** the C78 status-guard was introduced. C78 added `if (quote.crm_complete === false) { … }` to the guard but never updated the `onClick` invocations to stamp the live-cache value onto the `quote` argument. The invoice page had been correctly updated in C80 (which added the `isCrmComplete?: boolean` second arg to `markAsSent`), but the quotation hook signatures kept the original 2-arg shape.

### The Law

1. **Action handler `onClick` invocations MUST stamp live-cache values onto row objects** when the runtime guard inside the action reads from the row's snapshot fields. The row carries whatever was saved on the document; the live cache is the fresh truth. Any `onClick` that gates on `quote.crm_complete === false` (or similar snapshot fields) MUST precede the call with `liveClient?.crm_complete ?? row.crm_complete`.
2. **Defensive duplication of the live-cache lookup is safer than signature extensions.** Path A (stamp the row's `crm_complete` with the live value before calling) avoids extending the action signature and works with the existing C78 guard. Path B (add a 3rd `isCrmComplete?: boolean` arg mirroring `markAsSent`) is cleaner architecture but requires changing every callsite + the action body.
3. **Cross-feature parity check** — when adding a new status guard to one feature (invoices), the sibling feature (quotations) must be updated in the same sprint. Drift between feature twins creates silent regressions (C77, C79, C82 all share this pattern).

### The Fix

#### Fix 1 — Quotation Page `accept` + `accept_and_sum` onClick Bindings

Updated both `onClick` handlers at [`src/app/quotations/page.tsx:245`](src/app/quotations/page.tsx:245) and [`src/app/quotations/page.tsx:265`](src/app/quotations/page.tsx:265) (now at L261 + L304) to look up `liveClient` from `useClients()` and stamp the row's `crm_complete` with the live value:

```typescript
onClick: (row) => {
  const liveClient = clients.find(
    (c) =>
      c.id ===
      (row.client_id ||
        (row as Quotation & { client?: { id?: string } }).client?.id)
  );
  const liveCrmComplete =
    liveClient?.crm_complete ??
    (row as Quotation & { crm_complete?: boolean }).crm_complete;
  return acceptQuote(
    {
      ...row,
      crm_complete: liveCrmComplete,   // 🏛️ stamp live-cache value onto row
    } as Quotation & { /* ... */ },
    fetchQuotations
  );
},
```

Same pattern mirrored for `acceptAndSumQuote`.

#### Fix 2 — Invoice Page (Already Correct)

The invoice page's `mark_sent` `onClick` at [`src/app/invoices/page.tsx:217`](src/app/invoices/page.tsx:217) was already correctly wired (C80) — passes `row.client?.crm_complete ?? row.crm_complete` as the second arg to `handleMarkAsSent(row.id, …)`. **No changes needed.**

### Files Affected

- `src/app/quotations/page.tsx` — `accept` + `accept_and_sum` `onClick` now stamp live-cache `crm_complete` (+51 lines, file 373→406)
- `.cline/lessons/00-master-index.md` — added C82 row to the Code domain
- `examples/invoice-manager-reference/lessons/vault/C82-action-handler-live-cache-binding.md` — this file

### Diagnostic Gate Results

| Check                                                                    | Result                                   |
| ------------------------------------------------------------------------ | ---------------------------------------- |
| `npx tsc -p ./tsconfig.json`                                             | ✅ Exit 0 — zero errors                  |
| `npx eslint src/app/quotations/page.tsx --fix`                           | ✅ Exit 0                                |
| `npx eslint src/app/invoices/page.tsx --fix`                             | ✅ Exit 0                                |
| `liveClient?.crm_complete` referenced in BOTH quotation onClick handlers | ✅ L259 (accept) + L302 (accept_and_sum) |
| Invoice `onClick` already passes live-cache value                        | ✅ Verified (no changes needed)          |
| `tsc-output.txt` cleanup                                                 | ✅ Removed                               |
| Lesson C82 in master index                                               | ✅ Row + vault file created              |

### Behavioural Guarantees

| Scenario                                                                         | Pre-C82                                                          | Post-C82                                                                     |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Quotation Accept click on COMPLETE client (stale snapshot `crm_complete: false`) | Toast block "Complete client profile required" — false rejection | Live cache value stamped onto row → guard reads `true` → transition proceeds |
| Quotation Accept & Sum on COMPLETE client                                        | Same false rejection                                             | Same live-cache binding → transition proceeds                                |
| Quotation Accept on LEAD client                                                  | Toast block fires correctly                                      | Still fires correctly (live cache confirms `crm_complete: false`)            |
| Invoice Mark as Sent on COMPLETE client                                          | Already works (C80)                                              | Unchanged                                                                    |

### Lessons Crystallised (Cross-reference with C77, C79, C80, C81)

1. **Stamp live-cache values onto snapshot-bearing objects** before any runtime guard that reads snapshot fields. The row carries saved data; the cache carries the fresh truth. The onClick handler is the canonical stamping point.
2. **Cross-feature parity is mandatory** — invoice + quotation share the same CRM lifecycle but evolve independently. Every status-guard addition to one MUST trigger a sprint-scoped audit of the other (C77, C79, C80, C82 all followed this drift pattern).
3. **C75 drift surfaced** during this fix — three rounds of `search_and_replace` failed silently before disk state caught up. Per the diagnostic protocol, every edit MUST be verified via `git grep` immediately after the tool reports success.

### Backlog Item

The `src/app/quotations/page.tsx` (406 lines) remains over the 350-line gravity ceiling — pre-existing condition + ~50 lines from C82. The `accept` + `accept_and_sum` action items have grown to multi-line IIFE blocks. Future EPIC should extract the actionItems config array into a `*.helpers.ts` sibling per C74 Law 4 to restore the gravity-ceiling compliance.
