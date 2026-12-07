# C11 — Wizard `docNumber` Fallback `|| "CN-PREVIEW"/"INV-PREVIEW"` Hides the Stored Number in Read-Only Views

## Domain

**Code AI / Read-Only View Pipeline** — Stored number surfacing.

## Date

2026-07-30

## Incident

The credit note PDF header rendered `CN-2026-07-PREVIEW` instead of the actual stored `credit_note_number`. The invoice PDF header had the same `INV-XXXX-PREVIEW` fallback symptom.

## Root Cause

The wizard compilers default `docNumber` to a `-PREVIEW` placeholder when the source `formData.credit_note_number` / `formData.invoice_number` is missing. Read-only view pages lose the stored number because they synthesise a `formData`-shaped object from the Firestore record and the inline `|| "CN-PREVIEW"` fallback swallows the field.

## The Law (1-Sentence Imperative)

**The `contextFormData` spread is the canonical injection point for view-page-specific overrides — whenever the read-only view page has a Firestore value that the wizard compiler would otherwise default, set it via `enrichedContextFormData = { ...contextFormData, storedField: storedValue }` rather than patching the compiler defaults.**

## The Fix

```ts
const enrichedContextFormData = {
  ...contextFormData,
  subtotal: derivedSubtotal,
  vat_amount: derivedVatAmount,
  grand_total: derivedGrandTotal,
  // 🏛️ Surface the stored credit note number so the PDF header
  // renders `CN-XXXX-XX` instead of the compiler fallback `CN-PREVIEW`.
  credit_note_number: creditNote.credit_note_number || "CN-PREVIEW",
  invoice_number: creditNote.credit_note_number || "CN-PREVIEW",
};
```

## Files Affected

- `src/app/credit-notes/view/[id]/page.tsx` — added `enrichedWithNumber` spread with `credit_note_number` + `invoice_number`.
- `src/app/invoices/view/[id]/page.tsx` — added `enrichedWithNumber` spread with `invoice_number`.
