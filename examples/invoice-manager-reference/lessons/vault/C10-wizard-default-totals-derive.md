# C10 — `mapDocumentToEdit` / `mapInvoiceToCreditNoteDefaults` Default Totals to 0; Read-Only View Pages Must Re-Derive

## Domain

**Code AI / Read-Only View Pipeline** — Totals re-derivation.

## Date

2026-07-30

## Incident

Credit note PDF preview showed `Subtotal: R 0.00`, `VAT: R 0.00`, `TOTAL: R 0.00` in the summary box even though the line items rendered `R 2 222.00` correctly. The invoice PDF preview had the same `R 0.00` problem.

## Root Cause

The wizard default mappers (`mapDocumentToEdit`, `mapInvoiceToCreditNoteDefaults`) initialise `subtotal`, `vat_amount`, and `grand_total` to `0`. The interactive wizard re-derives them from the line items via a `useEffect` recalculation step. Read-only view pages do NOT run that effect — they must derive the totals from the composed line items at the same call site that feeds the data compiler.

## The Law (1-Sentence Imperative)

**The `Invoice.defaults.buildBaseDefaults` and `CreditNote.defaults.buildBaseDefaults` helpers zero-out financial totals because the wizard's recalculation step overwrites them — read-only view pages MUST compute the totals locally from composed line items before calling `compileInvoicePreviewPayload` / `compileCreditNotePreviewPayload`, not delegate to the wizard helpers.**

## The Fix

```ts
const derivedLineItems =
  contextFormData.line_items?.map((li) => ({
    total: Number(li.total ?? 0),
    vat_status: li.vat_status,
  })) ?? [];
const derivedSubtotal = derivedLineItems.reduce(
  (sum, li) => sum + Number(li.total ?? 0),
  0
);
const derivedVatRate = Number(contextFormData.vat_rate ?? 0.15);
const derivedVatAmount = contextFormData.charge_vat
  ? Math.round(derivedSubtotal * derivedVatRate * 100) / 100
  : 0;
const derivedGrandTotal = derivedSubtotal + derivedVatAmount;

const enrichedContextFormData = {
  ...contextFormData,
  subtotal: derivedSubtotal,
  vat_amount: derivedVatAmount,
  grand_total: derivedGrandTotal,
};

const compiled = compileCreditNotePreviewPayload(
  enrichedContextFormData,
  businessProfile,
  clients
);
```

## Files Affected

- `src/app/credit-notes/view/[id]/page.tsx` — added totals re-derivation block.
- `src/app/invoices/view/[id]/page.tsx` — same fix applied.
