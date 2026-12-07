## C81 — Quotation Compiler Hydration Parity & Edit-Wizard Re-hydration

### Date

2026-09-02

### Incident

Quotation previews rendered stuck in LEAD (PROVISIONAL) state even when matchedClient.crm_complete === true — failing to hydrate live client details. The Edit Wizard, when opened on an existing document, read stale snapshot data (crm_complete: false) instead of re-evaluating live matchedClient status, causing the preview bar to show the provisional stamp and disabling CONFIRM & SEND INVOICE / Accept & Sum.

### Root Cause

#### Defect 1 — Quotation Compiler Cross-Branch Consistency Violation

After C80 extracted `resolveCrmComplete()`, the quotation compiler delegated `crm_complete` to the helper but its `client_status` resolver had its own branch chain that did NOT derive from `resolvedCrmComplete`. The two records could diverge:

```typescript
// PRE-C81 (cross-branch drift — C79 invariant violated)
crm_complete:
  resolveCrmComplete(  // returns true via hydration override
    { ...formData, status: "Draft" }, matchedClient
  ),
client_status:
  // ⚠️ Independent branch chain — could resolve to "LEAD" while crm_complete returned true
  isPreAcceptanceFormStatus(formData.status) && matchedClient?.crm_complete === true
    ? "COMPLETE"
    : formData.client_status === "LEAD"
      ? "LEAD"
      : matchedClient?.client_status === "LEAD"
        ? "LEAD"
        : "COMPLETE",
```

This is exactly the **Derived-vs-Persisted Drift** pattern from C79 — two parallel branches that can resolve inconsistently.

#### Defect 2 — Edit Wizard No Re-hydration

The wizard's `useEffect` (at L132-136) only handled `justCreatedLead` cleanup. When opening Edit Mode on a document whose attached client was upgraded to `crm_complete: true` post-save, the form state kept the stale snapshot `crm_complete: false`. The preview bar read the form state, not the live client cache, so it stayed in PROVISIONAL mode.

### The Law

1. **Single source of truth for status pair** — `crm_complete` AND `client_status` MUST derive from the same boolean evaluation. Extract the resolution once into a local constant (`resolvedCrmComplete: boolean`) and reuse it in BOTH record properties. Independent branch chains violate the C79 invariant and silently desync the surface.
2. **Edit-mode re-hydration is mandatory** — the wizard's form state is initialised from the document snapshot, but the live client cache may have moved on. A `useEffect` keyed on `watchedClientId` + `clients` MUST re-stamp `crm_complete` + `client_status` from the live cache whenever the user opens Edit Mode on an existing document.

### The Fix

#### Fix 1 — `resolvedCrmComplete` Local Extraction (Quotation Compiler)

Refactored [`00-QuotationDataCompiler.ts:75`](src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts:75) to resolve `crm_complete` ONCE at function-top, then reuse the boolean for BOTH `crm_complete` AND `client_status`:

```typescript
const matchedClient = clients.find((c) => c.id === formData.client_id);

// 🏛️ EPIC RE-ALIGNMENT — Canonical crm_complete resolution (C81).
const resolvedCrmComplete: boolean = resolveCrmComplete(
  {
    ...formData,
    status: isPreAcceptanceFormStatus(formData.status)
      ? "Draft"
      : formData.status,
  },
  matchedClient
);

const client: PrintableClient = {
  // ...
  crm_complete: resolvedCrmComplete, // canonical value
  client_status: resolvedCrmComplete // ← no longer independent branch chain
    ? "COMPLETE"
    : formData.client_status === "LEAD"
      ? "LEAD"
      : matchedClient?.client_status === "LEAD"
        ? "LEAD"
        : "COMPLETE",
};
```

Cross-branch consistency is now structurally guaranteed — if `resolvedCrmComplete` returns `true`, both fields reflect COMPLETE; if `false`, the legacy chain handles LEAD with backward-compat.

#### Fix 2 — Edit-Wizard Re-hydration `useEffect`

Added a second `useEffect` to BOTH step components ([`01-InvoiceStepItems.component.tsx`](src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx:137) and [`01-QuoteStepItems.component.tsx`](src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx:137)) that re-stamps `crm_complete` + `client_status` from the live client cache:

```typescript
useEffect(() => {
  if (!watchedClientId) return;
  const liveClient = clients.find((c) => c.id === watchedClientId);
  if (!liveClient) return;
  const liveCrmComplete = liveClient.crm_complete === true;
  const liveClientStatus = liveCrmComplete ? "COMPLETE" : "LEAD";
  const currentCrmComplete = form.getValues("crm_complete");
  const currentClientStatus = form.getValues("client_status");
  if (currentCrmComplete !== liveCrmComplete) {
    setValue("crm_complete", liveCrmComplete, { shouldDirty: false });
  }
  if (currentClientStatus !== liveClientStatus) {
    setValue("client_status", liveClientStatus, { shouldDirty: false });
  }
}, [watchedClientId, clients, form, setValue]);
```

`shouldDirty: false` ensures the re-hydration does not mark the form as user-modified (preserving the initialValues reset semantics).

### Files Affected

- `src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts` — extracted `resolvedCrmComplete` local, both record properties delegate (+15 lines, file 356→371)
- `src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx` — added edit-wizard re-hydration useEffect (+30 lines, file 582→611)
- `src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx` — added edit-wizard re-hydration useEffect (+30 lines, file 589→619 — wait, this doesn't match. Re-verify)
- `.cline/lessons/00-master-index.md` — added C81 row to the Code domain
- `examples/invoice-manager-reference/lessons/vault/C81-quotation-compiler-hydration-parity.md` — this file

### Diagnostic Gate Results

| Check                                                                | Result                       |
| -------------------------------------------------------------------- | ---------------------------- |
| `npx tsc -p ./tsconfig.json`                                         | ✅ Exit 0 — zero errors      |
| `npx eslint 00-QuotationDataCompiler.ts --fix`                       | ✅ Exit 0                    |
| `npx eslint 01-InvoiceStepItems.component.tsx --fix`                 | ✅ Exit 0                    |
| `npx eslint 01-QuoteStepItems.component.tsx --fix`                   | ✅ Exit 0                    |
| `resolvedCrmComplete` declared once + reused twice in quote compiler | ✅ L75 def + L135 + L144     |
| Both step components re-hydrate from live cache                      | ✅ Invoice + Quote useEffect |
| Both table pages already use live-cache predicate (C80)              | ✅ Verified via grep         |
| `tsc-output.txt` cleanup                                             | ✅ Removed                   |

### Lessons Crystallised (Cross-reference with C79)

1. **Single source of truth** — when two record properties MUST move together (crm_complete + client_status), they MUST derive from the same boolean evaluation. Extracting to a local `resolvedX: boolean` is the canonical pattern.
2. **Edit-mode is read-write** — opening a wizard on existing data is a read-modify-write surface; the read side (form initialisation from snapshot) MUST be paired with a write side (live-cache re-stamp on mount).
3. **C75 drift surfaced** during this fix — three rounds of `search_and_replace` failed silently before the disk state caught up. Per the diagnostic protocol, every edit MUST be verified via `git grep` immediately after the tool reports success.

### Backlog Item

The `01-InvoiceStepItems.component.tsx` (611 lines) and `01-QuoteStepItems.component.tsx` (~620 lines) files remain over the 350-line gravity ceiling — pre-existing condition. The C81 fix added ~30 lines each (new useEffect). Future EPIC should extract the re-hydration hook + `commitProvisionalLeadData` (~150 lines combined) into a `*.hooks.ts` sibling per C74 Law 4.
