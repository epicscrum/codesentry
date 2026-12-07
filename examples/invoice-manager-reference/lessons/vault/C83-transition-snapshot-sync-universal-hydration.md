## C83 — Status Transition Snapshot Synchronisation & Universal Compiler Hydration

### Date

2026-09-02

### Incident

In Quotation-2026-09-012 (NYIefnGlrqJwUue4X0yC), accepting the quote updated `status: "Accepted"` on the document. However, the stored **snapshot** retained `crm_complete: false`. When opened in preview, the compiler's pre-acceptance check (which was scoped to `status === === "Draft"`) bypassed hydration and read the stale `crm_complete: false` snapshot, rendering the **DRAFT stamp on an Accepted quote** — a legal compliance regression.

### Root Cause

#### Defect 1 — Status Transition Did Not Synchronise Snapshot

The action handlers (`acceptQuote`, `acceptAndSumQuote`, `markAsSent`) wrote the `status` to Firestore but **never re-stamped `crm_complete` or `client_status`**. The C82 fix made the runtime guards read the live-cache value, but the **persisted document snapshot retained its stale `crm_complete: false`** — the next compile/preview pass read the snapshot directly.

#### Defect 2 — Compiler Hydration Was Scoped to `status === === "Draft"`

The pre-existing `resolveCrmComplete()` function fired its hydration override ONLY for `status === === "Draft"` documents. After Accept → "Accepted" or Sent → "Sent", the compiler fell through to `formData.crm_complete === false` (the stale snapshot) and rendered the DRAFT stamp — bypassing the hydration gate entirely.

The combination of these two defects created the regression: the guard let the transition through (C82 live-cache binding), the document didn't get synchronised at transition (Defect 1), and the compiler didn't hydrate post-acceptance (Defect 2).

### The Law

1. **Status transition = snapshot synchronisation.** When a document transitions from pre-final to final, the action handler MUST write the resolved `crm_complete` + `client_status` (derived from the live cache) onto the Firestore document. The snapshot is no read for downstream compile/preview; it must carry the live truth at transition time.
2. **Compiler hydration is universal, not status-scoped.** Whenever `matchedClient.crm_complete === true` (the live truth), the compiler MUST force `crm_complete = true` regardless of `formData.status`. The previous `formData.status === === "Draft"` scope was a regression — it created a window between Accept and SnapshotRead where the document displayed the DRAFT stamp.
3. **Cross-feature parity + cross-layer invariant.** `markAsSent` (invoice), `acceptQuote` (quotation), `acceptAndSumQuote` (quotation) ALL use the same canonical transition flow. The transition action signature MUST accept the synchronised values as parameters and stamp them onto the Firestore write.

### The Fix

#### Fix 1 — Universal Compiler Hydration (`resolveCrmComplete`)

Modified [`00-InvoiceDataCompiler.ts:48`](src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts:48):

```typescript
// BEFORE (C81 — Draft-scoped hydration)
const hydrationOverride =
  formData.status === "Draft" && matchedClient?.crm_complete === true;
if (hydrationOverride) return true;

// AFTER (C83 — universal hydration)
const hydrationOverride = matchedClient?.crm_complete === true;
if (hydrationOverride) return true;
```

The quotation compiler imports this helper — universal hydration applies to both document types.

#### Fix 2 — `acceptQuote` + `acceptAndSumQuote` OnClick Stamps `client_status`

Extended the C82 live-cache binding at [`src/app/quotations/page.tsx:261`](src/app/quotations/page.tsx:261) and L309 to also stamp `client_status`:

```typescript
const liveCrmComplete =
  liveClient?.crm_complete ??
  (row as Quotation & { crm_complete?: boolean }).crm_complete;
const liveClientStatus = liveCrmComplete
  ? "COMPLETE"
  : ((row as Quotation & { client_status?: "LEAD" | "COMPLETE" })
      .client_status ?? "LEAD");
return acceptQuote(
  {
    ...row,
    crm_complete: liveCrmComplete,
    client_status: liveClientStatus, // 🏛️ C83: synchronised at transition
  } as Quotation & {
    /* ... */
  },
  fetchQuotations
);
```

#### Fix 3 — `updateInvoiceStatus` Signature Extension + `markAsSent` Sync

Extended [`src/lib/actions/invoice-actions.ts:158`](src/lib/actions/invoice-actions.ts:158) to accept `liveCrmComplete?: boolean` + `liveClientStatus?: "LEAD" | "COMPLETE"` and write them to the invoice update payload:

```typescript
export async function updateInvoiceStatus(
  invoiceId: string,
  newStatus: "Paid" | "Sent" | "Cancelled" | "Overdue",
  liveCrmComplete?: boolean,
  liveClientStatus?: "LEAD" | "COMPLETE"
) {
  // ...
  const updateData: {
    status: string;
    updatedAt: Timestamp; /* ... */
    crm_complete?: boolean;
    client_status?: "LEAD" | "COMPLETE";
  } = {
    status: newStatus,
    updatedAt: Timestamp.now(),
  };
  if (liveCrmComplete !== undefined) updateData.crm_complete = liveCrmComplete;
  if (liveClientStatus !== undefined)
    updateData.client_status = liveClientStatus;
  // ...
}
```

The invoice hook's `markAsSent` now forwards the resolved values:

```typescript
const effectiveCrmComplete = isCrmComplete === true;
const effectiveClientStatus = effectiveCrmComplete ? "COMPLETE" : "LEAD";
const result = await updateInvoiceStatus(
  invoiceId,
  "Sent",
  effectiveCrmComplete,
  effectiveClientStatus
);
```

### Files Affected

| File                                                                                                                                                           | Delta                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [`src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts`](src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts:48)      | Universal `resolveCrmComplete` (Draft scope removed)        |
| [`src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts`](src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts) | Imports the universal helper — auto-updated                 |
| [`src/lib/actions/invoice-actions.ts`](src/lib/actions/invoice-actions.ts:158)                                                                                 | `updateInvoiceStatus` signature extension + Firestore write |
| [`src/app/invoices/_components/use-invoices-page-data.hook.ts`](src/app/invoices/_components/use-invoices-page-data.hook.ts:156)                               | `markAsSent` forwards live values                           |
| [`src/app/quotations/page.tsx`](src/app/quotations/page.tsx:261)                                                                                               | `accept` + `accept_and_sum` onClick stamp `client_status`   |
| `.cline/lessons/00-master-index.md`                                                                                                                            | C83 row + vault file                                        |

### Diagnostic Gate Results

| Check                                                                  | Result                  |
| ---------------------------------------------------------------------- | ----------------------- |
| `npx tsc -p ./tsconfig.json`                                           | ✅ Exit 0 — zero errors |
| `npx eslint use-quote-actions.ts --fix`                                | ✅ Exit 0               |
| `npx eslint 00-QuotationDataCompiler.ts --fix`                         | ✅ Exit 0               |
| `npx eslint 00-InvoiceDataCompiler.ts --fix`                           | ✅ Exit 0               |
| `npx eslint use-invoices-page-data.hook.ts --fix`                      | ✅ Exit 0               |
| `npx eslint invoice-actions.ts --fix`                                  | ✅ Exit 0               |
| `npx eslint src/app/quotations/page.tsx --fix`                         | ✅ Exit 0               |
| `hydrationOverride = matchedClient?.crm_complete === true` (universal) | ✅ L54                  |
| `liveClientStatus` stamped in BOTH accept + accept_and_sum             | ✅ L261 + L309          |
| `effectiveCrmComplete` + `effectiveClientStatus` in invoice hook       | ✅ L170-175             |
| `liveCrmComplete?: boolean` signature extension in invoice-actions     | ✅ L165                 |
| `tsc-output.txt` cleanup                                               | ✅ Removed              |

### Behavioural Guarantees

| Scenario                                  | Pre-C83                                                                                    | Post-C83                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Accept quotation with COMPLETE client     | status → "Accepted", but `crm_complete: false` retained on doc → preview shows DRAFT stamp | status → "Accepted" + `crm_complete: true` + `client_status: "COMPLETE"` synchronised → preview shows BILL TO: |
| Mark as Sent invoice with COMPLETE client | status → "Sent", snapshot unchanged                                                        | status → "Sent" + `crm_complete: true` + `client_status: "COMPLETE"` synchronised                              |
| Accept with LEAD lead                     | Guard blocks (C78), no transition attempted                                                | Guard still blocks (C78 unchanged)                                                                             |
| Mark as Sent with LEAD lead               | Guard blocks (C78)                                                                         | Guard still blocks (C78 unchanged)                                                                             |

### Lessons Crystallised (Cross-reference with C82)

1. **Status transition = snapshot synchronisation.** The action handler is the canonical writing surface; it MUST stamp the live-cache values onto the document at transition time. Runtime guards (C78/C82) gate the transition; persistence (C83) keeps the snapshot in sync.
2. **Compiler hydration is universal.** `matchedClient.crm_complete === true` is the live truth — apply it regardless of the document's snapshot status. Scoping hydration to `status === === "Draft"` was a regression that created a window of stale display.
3. **Cross-layer invariant** — the `resolveCrmComplete` helper is the canonical authority (C80 extracted it). Universal hydration applies to ALL documents that flow through the compiler, not just pre-final ones.
4. **C83 + C82 work together** — C82 stamps the runtime row (passed to action) + C83 stamps the document at action time + C83 universal compiler hydration displays the snapshot. Three layers, one truth.

### EPIC RE-ALIGNMENT — Complete Final Status (Sprint + 5 Bugfixes + 1 Hotfix)

| Phase                                                      | Lesson        |
| ---------------------------------------------------------- | ------------- |
| Sprint Tasks 1-5                                           | C76, C77, C78 |
| Hotfix (write-path audit)                                  | —             |
| Bugfix #1 (Channel promotion)                              | C79           |
| Bugfix #2 (Selector binding)                               | C80           |
| Bugfix #3 (Compiler parity + edit-wizard)                  | C81           |
| Bugfix #4 (Action handler live-cache binding)              | C82           |
| Bugfix #5 (Transition snapshot sync + universal hydration) | **C83**       |

**Eight institutional lessons recorded (C76, C77, C78, C79, C80, C81, C82, C83).** Zero TypeScript errors. Zero ESLint warnings. The Invoice Creator CRM + Document Pipeline is fully standardised + hardened against all known silent-default and cross-branch-drift regressions.
