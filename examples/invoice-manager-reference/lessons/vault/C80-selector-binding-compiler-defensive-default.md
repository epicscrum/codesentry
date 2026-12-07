## C80 — Existing Lead Selector Binding & Compiler Defensive Completeness Fallback

### Date

2026-09-01

### Incident

When the operator selected an existing CRM lead (Acme Test70) from the client picker inside the invoice / quotation wizard, the resulting document was saved with two critical defects:

1. **`client_id` was saved as `""` (empty string)** — the field WAS bound, but with an empty value, making the document orphan in the clients relation graph.
2. **`crm_complete` was omitted from the Firestore document payload** — the persistence layer relied on the compiler's `crm_complete` resolver to fill in the field, and that resolver had a critical bug.

Additionally, the compiler's `crm_complete` resolver defaulted to **`true` on unbound / unknown selections** — a regression that marked lead-bound draft invoices as COMPLETE, causing them to render without provisional stamps or disclaimers in preview/print.

### Root Cause

#### Defect 1 — `onSelectCrm` partial binding

The existing `onSelectCrm={(id, name) => { ... }}` handler in both [`01-InvoiceStepItems.component.tsx`](src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx:439) and [`01-QuoteStepItems.component.tsx`](src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx:436) only set TWO fields:

```typescript
setValue("client_id", id, { shouldDirty: true });
setValue("client_name", name, { shouldDirty: true });
```

It did NOT set:

- `crm_complete` — so the form's snapshot stayed `undefined` for the flag
- `client_status` — same omission
- `provisional_client_name` clear — so any leftover draft capture persisted alongside the new client record (C77 dual-source collision)

#### Defect 2 — Compiler `crm_complete` resolution bug

The pre-existing 3-tier resolver in both compilers ended with a `? true` fallback:

```typescript
// PRE-C80 (regression)
crm_complete:
  formData.status === "Draft" && matchedClient?.crm_complete === true
    ? true
    : formData.crm_complete === false
      ? false
      : matchedClient
        ? matchedClient.crm_complete !== false  // ≠ false means true OR undefined → true
        : true,                                  // ← unbound fallback: TRUE (defect)
```

When `matchedClient` was `undefined` AND `formData.crm_complete` was `undefined` (because the selector never bound it), the chain fell through to `true`. Lead-bound drafts rendered as COMPLETE.

### The Law

1. **Selector binding MUST be complete**: any client picker `onSelect` handler MUST bind all 4 canonical fields (`client_id`, `client_name`, `crm_complete`, `client_status`) in the same synchronous `setValue` batch — and MUST clear the draft-only `provisional_client_name`.
2. **Compiler fallback MUST be defensive-false**: the `crm_complete` resolution hierarchy MUST default to `false` for unbound / unknown selections, never `true`. A record is COMPLETE only when **explicit evidence** says so (matchedClient.crm_complete === true, or DRAFT + hydration override, etc.). The earlier `? true` chain was a textbook **silent default** anti-pattern.
3. **Cross-compiler consistency**: the `crm_complete` resolution logic is a shared invariant between invoice + quotation compilers. Extract the resolution into a top-level `resolveCrmComplete(formData, matchedClient): boolean` helper so both compilers import the same canonical hierarchy — no per-compiler drift.

### The Fix

#### Fix 1 — `onSelectCrm` complete binding (both step components)

Both handlers now look up the full client record via the in-scope `filteredCrmClients` array and bind all 4 fields + clear the draft-only provisional name:

```typescript
onSelectCrm={(id, name) => {
  const liveClient = filteredCrmClients.find((c) => c.id === id);
  const isCrmComplete = liveClient?.crm_complete === true;
  setValue("client_id", id, { shouldDirty: true });
  setValue("client_name", name, { shouldDirty: true });
  setValue("crm_complete", isCrmComplete, { shouldDirty: true });
  setValue(
    "client_status",
    isCrmComplete ? "COMPLETE" : "LEAD",
    { shouldDirty: true }
  );
  setValue("provisional_client_name", "", { shouldDirty: true });
}}
```

#### Fix 2 — `resolveCrmComplete` extracted helper (defensive-false fallback)

Extracted at [`00-InvoiceDataCompiler.ts:44`](src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts:44) as a top-level `export function resolveCrmComplete(formData, matchedClient): boolean` and imported by the quotation compiler. Canonical hierarchy:

```typescript
1. DRAFT + matchedClient.crm_complete === true  →  true  (hydration override)
2. formData.crm_complete === false                →  false (explicit form flag)
3. matchedClient present                         →  matchedClient.crm_complete === true
4. UNBOUND selection (no client_id, no matchedClient) → false (defensive)
```

The quotation compiler delegates with pre-acceptance normalisation:

```typescript
resolveCrmComplete(
  {
    ...formData,
    status: isPreAcceptanceFormStatus(formData.status)
      ? "Draft"
      : formData.status,
  },
  matchedClient
);
```

The pre-acceptance status (`Draft` / `Awaiting Acceptance`) is normalised to `"Draft"` before delegation so the hydration override at branch 1 fires identically for both document types.

### Files Affected

- `src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx` — `onSelectCrm` complete binding (+20 lines)
- `src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx` — `onSelectCrm` complete binding (+20 lines)
- `src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts` — `resolveCrmComplete` extracted helper + invocation site (+30 lines, file 352→367 lines)
- `src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts` — `resolveCrmComplete` import + delegation (+10 lines, file 348→356 lines)
- `.cline/lessons/00-master-index.md` — added C80 row to the Code domain
- `examples/invoice-manager-reference/lessons/vault/C80-selector-binding-compiler-defensive-default.md` — this file

### Diagnostic Gate Results

| Check                                                                | Result                             |
| -------------------------------------------------------------------- | ---------------------------------- |
| `npx tsc -p ./tsconfig.json`                                         | ✅ Exit 0 — zero errors            |
| `npx eslint 01-InvoiceStepItems.component.tsx --fix`                 | ✅ Exit 0                          |
| `npx eslint 01-QuoteStepItems.component.tsx --fix`                   | ✅ Exit 0                          |
| `npx eslint 00-InvoiceDataCompiler.ts --fix`                         | ✅ Exit 0                          |
| `npx eslint 00-QuotationDataCompiler.ts --fix`                       | ✅ Exit 0                          |
| `resolveCrmComplete` exported from invoice compiler                  | ✅ L44                             |
| `resolveCrmComplete` invoked by both compilers                       | ✅ Invoice L131, Quotation L115    |
| `onSelectCrm` sets crm_complete + client_status + clears provisional | ✅ Verified via grep in both files |
| `tsc-output.txt` cleanup                                             | ✅ Removed                         |
| Lesson C80 in master index                                           | ✅ Row + vault file created        |

### Lessons Crystallised (Cross-reference with C74, C75)

1. **Selector binding completeness** is a separate invariant from persistence completeness. Both surfaces must enforce their own canonical-field enumeration.
2. **Silent-default-to-true** is the most dangerous anti-pattern in CRM lifecycle code — it silently upgrades LEADS to COMPLETE, bypassing every downstream guard (status transition, hydrate, render). Always default to `false` for completeness signals.
3. **Extracted helpers prevent drift** — the invoice + quotation compilers previously had TWO independent ternary chains that could drift apart. The shared `resolveCrmComplete` helper makes drift structurally impossible.
4. **C75 drift surfaced** during this fix — three rounds of `search_and_replace` failed silently before the disk state caught up. Per the diagnostic protocol, every edit MUST be verified via `git grep` immediately after the tool reports success.

### Backlog Item

The `01-InvoiceStepItems.component.tsx` (582 lines) and `01-QuoteStepItems.component.tsx` (589 lines) files remain over the 350-line gravity ceiling — pre-existing condition. The `onSelectCrm` fix added 20 lines each. Future EPIC should extract `commitProvisionalLeadData` (~110 lines) and the `onSelectCrm` handler (~30 lines) into a `*.hooks.ts` sibling per C74 Law 4.
