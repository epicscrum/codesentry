# C7 — Modular Wizard Compiler Inputs Are Not Direct Substitutes for Snapshot Fetchers

## Domain

**Code AI / Wizard Pipeline** — Compiler input contract.

## Date

2026-07-30

## Incident

The `compileCreditNotePreviewPayload(formData, businessProfile, clients)` wizard compiler accepts an `ExtendedCreditNoteFormData` shape (the wizard's RHF state). When the read-only view page attempts to drive the SAME compiler from a Firestore `CreditNote` record, the inputs don't match — the compiler expects `InvoiceWithComputedFields` (the source invoice).

## Root Cause

The wizard compiler is the canonical RHF → PDF mapper. The view page is a read-only snapshot consumer. The two flows share a _destination_ (PDF shape) but not an _input_ (RHF state vs Firestore record).

## The Law (1-Sentence Imperative)

**The wizard compiler is the canonical RHF → PDF mapper; the view page is a read-only snapshot consumer — to bridge them, the view page MUST reverse-synthesise an `InvoiceWithComputedFields` from the stored `CreditNote` fields and feed the canonical compiler, NOT fork the compiler into a serializable-input variant.**

## The Fix

```diff
- const compiled = compileCreditNotePreviewPayload(creditNote, ...);
+ const compiledSourceInvoice: InvoiceWithComputedFields = {
+   ...(creditNote as unknown as Invoice),
+   id: creditNote.original_invoice_id ?? creditNote.id,
+   client_name: (creditNote as { client_name?: string }).client_name ?? "",
+   invoice_number: creditNote.original_invoice_number ?? "",
+   date: creditNote.issue_date,
+   ...
+ };
+ const contextFormData = mapInvoiceToCreditNoteDefaults(compiledSourceInvoice, buildArgs);
+ const compiled = compileCreditNotePreviewPayload(contextFormData, businessProfile, clients);
```

## Files Affected

- `src/app/credit-notes/view/[id]/page.tsx` — refactored to synthesise `InvoiceWithComputedFields`.
