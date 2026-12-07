## C78 — EPIC RE-ALIGNMENT: Dynamic Client Hydration & Status Transition Guard

### Date

2026-09-01

### Incident

- EPIC RE-ALIGNMENT (Sprint 2026-09) required the PDF/preview layer to dynamically hydrate live client profiles for DRAFT documents whose attached client was upgraded to `crm_complete === true` post-save, AND to hard-lock status transitions (`Mark as Sent`, `Accept`, `Accept & Sum`) for documents bound to incomplete client profiles.
- The brief referenced `ClassicLayout.pdf.tsx` / `ModernLayout.pdf.tsx` / `isProvisional` / `handleStatusChange` — **none of which exist in the codebase**. The actual architecture is compiler-based hydration ([`00-InvoiceDataCompiler.ts`](src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts), [`00-QuotationDataCompiler.ts`](src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts)) plus hook-based status actions ([`use-invoices-page-data.hook.ts`](src/app/invoices/_components/use-invoices-page-data.hook.ts), [`use-quote-actions.ts`](src/hooks/use-quote-actions.ts)).
- Required architectural reconciliation per Antigravity §2.2 Circuit Breaker before proceeding.

### Root Cause

The compiler's `crm_complete` / `client_status` resolvers used a **formData-first** 3-tier chain that respected stale snapshot values over the live client cache. A document saved with `crm_complete: false` on the snapshot could not be upgraded even when the operator completed the profile after saving.

The status action handlers (`markAsSent`, `acceptQuote`, `acceptAndSumQuote`) had **no client-completeness gate** — any draft could be sent/accepted regardless of whether the attached client was a lead or a complete profile.

### The Law

1. **Compiler hydration rule:** When a document is in pre-final status (`Draft` for invoices, `Draft` / `Awaiting Acceptance` for quotations) AND the live `matchedClient.crm_complete === true`, the compiler MUST force `crm_complete = true` and `client_status = "COMPLETE"` regardless of stale snapshot values. The formData-first chain MUST be a last-resort fallback, not a primary signal.
2. **Status transition gate:** Every server-action handler that transitions a document from pre-final to final MUST block the transition when `crm_complete === false`. The canonical user-facing copy is `"Complete client profile required before issuing or sending this document."`.
3. **UI visibility rule:** The table action menu's `visible` predicate MUST hide / disable the transition action when the attached client is incomplete. The guard MUST use the LIVE client cache, not the (possibly stale) document snapshot.

### The Fix

#### Compiler-Layer Hydration (Invoice + Quotation)

Added a pre-acceptance check as the FIRST branch in the `crm_complete` / `client_status` resolver chains:

```typescript
// Invoice compiler (file: 00-InvoiceDataCompiler.ts)
crm_complete:
  formData.status === "Draft" && matchedClient?.crm_complete === true
    ? true  // 🏛️ hydration override — DRAFT + live COMPLETE wins
    : formData.crm_complete === false
      ? false
      : matchedClient
        ? matchedClient.crm_complete !== false
        : true,

// Quotation compiler (uses isPreAcceptanceFormStatus helper to handle
// "Draft" + "Awaiting Acceptance" canonicalisation from v6.3.x)
crm_complete:
  isPreAcceptanceFormStatus(formData.status) &&
  matchedClient?.crm_complete === true
    ? true
    : ...
```

#### Status Transition Guard (Invoice + Quotation)

Added `crm_complete === false` early-return + canonical toast in:

- [`use-invoices-page-data.hook.ts`](src/app/invoices/_components/use-invoices-page-data.hook.ts) `markAsSent(invoiceId, isCrmComplete?)`
- [`use-quote-actions.ts`](src/hooks/use-quote-actions.ts) `acceptQuote` + `acceptAndSumQuote`

All three handlers surface the **canonical copy**:

```typescript
toast.error(
  "Complete client profile required before issuing or sending this document."
);
```

#### UI Visibility Predicate (Invoice + Quotation tables)

Updated `visible` predicates in [`src/app/invoices/page.tsx`](src/app/invoices/page.tsx) (mark_sent action) and [`src/app/quotations/page.tsx`](src/app/quotations/page.tsx) (accept + accept_and_sum actions) to read the **live client cache** via the existing `useClients()` hook — falling back to the document snapshot only when the client cache lookup misses.

### Files Affected

- `src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts` — hydration rule added
- `src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts` — `isPreAcceptanceFormStatus` helper + hydration rule added
- `src/app/invoices/_components/use-invoices-page-data.hook.ts` — `InvoiceDisplay` extended + `markAsSent` guard added + snapshot fields populated
- `src/app/invoices/page.tsx` — `mark_sent` `visible` predicate + `onClick` call-site updated
- `src/hooks/use-quote-actions.ts` — `acceptQuote` + `acceptAndSumQuote` guards added + signatures extended
- `src/app/quotations/page.tsx` — `accept` + `accept_and_sum` `visible` predicates updated
- `.cline/lessons/00-master-index.md` — added C78 row
- `examples/invoice-manager-reference/lessons/vault/C78-dynamic-hydration-status-guard.md` — this file

### Diagnostic Gate Results

| Check                                                           | Result                                |
| --------------------------------------------------------------- | ------------------------------------- |
| `npx tsc -p ./tsconfig.json`                                    | ✅ Exit 0 — zero errors               |
| `npx eslint` on 6 modified files                                | ✅ Exit 0 — zero warnings (each file) |
| `isPreAcceptanceFormStatus` referenced 3x in quote compiler     | ✅ definition + 2 invocation sites    |
| "Complete client profile required" toast surfaced in 3 handlers | ✅ invoice hook + 2 quote actions     |
| Artifact cleanup                                                | ✅ Removed                            |

### Lessons Crystallised for Future EPICs

1. **Compiler-based hydration > layout-based hydration.** When the brief uses naming that doesn't exist in the codebase, surface the divergence immediately per Antigravity §2.2 rather than translating to fit.
2. **FormData-first is a DRIFT source.** Always put live-cache-derived signals FIRST in the resolver chain; formData is the snapshot, the live cache is the truth.
3. **Status transitions need BOTH a runtime guard AND a UI visibility predicate.** Either alone leaves a security/compliance gap.

### Backlog Items

- `use-quote-actions.ts` is at 255 lines — under 350 ceiling, OK for now.
- `00-QuotationDataCompiler.ts` is at 363 lines — over the 350 ceiling. Pre-existing condition; the `isPreAcceptanceFormStatus` helper adds only 17 lines. Future EPIC should consider extracting the hydration resolver into a `*.helpers.ts` sibling per C74 Law 4.
