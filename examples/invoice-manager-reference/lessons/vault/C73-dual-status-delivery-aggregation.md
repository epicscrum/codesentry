# C73 — v8.0.2 — Dual-Status Delivery Note Aggregation (DELIVERED + DRAFT)

## Domain

**Code AI / Modal UX Contract** — Partial delivery note quantity caps & user-facing state badges.

## Date

2026-08-30

## Incident

EPIC-DATA-004 Part 2 originally implemented `fetchDeliveredQuantitiesForInvoice` which queried ONLY DELIVERED delivery notes to compute the modal's max-deliverable per-line cap. The implication: a user could open the partial-delivery modal for an invoice that ALREADY had a DRAFT delivery note committing some of the line items, enter the same quantities for a new dispatch, and submit — creating TWO concurrent partials racing for the same line items. The persisted `quantity_delivered` values would both reflect the user-typed amount, and only the FIRST note to be marked DELIVERED would record the truth; the second would double-count.

## Root Cause

The original Part 2 cap formula was `max = invoiced − DELIVERED_totals`, which silently ignored DRAFT notes. A DRAFT note's `items` array already represents committed quantities that the user CONFIRMED at creation time; those quantities are no longer available for a NEW dispatch. The "single Firestore query" approach (`status == "DELIVERED"`) was correct for the PDF-side Outstanding Items Block (which is a historical readout) but WRONG for the modal's cap computation (which is a forward-looking "what can I still ship?" calculation).

## The Law (1-Sentence Imperative)

**The partial-delivery modal's max-deliverable per line MUST subtract BOTH the cumulative DELIVERED totals AND the cumulative DRAFT totals from the invoiced quantity — a DRAFT delivery note has already committed its items to the invoice and those items are unavailable for new dispatches until the draft is deleted or marked DELIVERED.**

## The Fix

### 1. New combined Firestore query

```ts
// src/app/invoices/_components/PartialDeliveryModal.helpers.ts
export async function fetchDeliveryStateForInvoice(
  firestore: Firestore,
  invoiceId: string
): Promise<DeliveryStateByDescription> {
  const snap = await getDocs(
    query(
      collection(firestore, "delivery-notes"),
      where("invoice_id", "==", invoiceId),
      where("status", "in", ["DELIVERED", "DRAFT"])
    )
  );
  // ... split into { delivered: {}, draft: {} } by status ...
}
```

The previous two parallel queries (`fetchDeliveredQuantitiesForInvoice` + `fetchDraftDeliveryNotesForInvoice`) merged into one `status in ["DELIVERED", "DRAFT"]` query, halving the Firestore round-trips. The `in` filter on `status` requires the existing `delivery-note-status` index (which already exists for the previous single-status queries).

### 2. Extended QuantityCap type with `delivered_total` + `draft_total`

```ts
export type QuantityCap = {
  max: number;
  locked: boolean;
  delivered_total?: number; // sum of DELIVERED per line
  draft_total?: number; // sum of DRAFT per line
};
```

Optional fields preserve backward compat with callers that pre-date Part 7 (the `computeQuantityCaps` function auto-detects legacy single-map vs new dual-state map inputs).

### 3. Dual-state badge rendering in the row component

```tsx
// src/app/invoices/_components/PartialDeliveryLineItemRow.tsx
{
  cap.delivered_total > 0 ? (
    <span className="bg-emerald-100 text-emerald-800">N Delivered</span>
  ) : null;
}
{
  cap.draft_total > 0 ? (
    <span className="bg-amber-100 text-amber-800">N in Draft</span>
  ) : null;
}
{
  locked ? (
    <span>100% Fulfilled</span>
  ) : cap.max < ordered ? (
    <span>Remaining N</span>
  ) : null;
}
```

Green (DELIVERED) + Amber (DRAFT) badges render SIDE-BY-SIDE when both are positive. The overall "Remaining N / 100% Fulfilled" badge below reflects the NET remaining deliverable quantity (`invoiced − delivered − draft`).

## Companion Files

- [`src/app/invoices/_components/PartialDeliveryModal.helpers.ts`](src/app/invoices/_components/PartialDeliveryModal.helpers.ts:282) — `fetchDeliveryStateForInvoice` (new combined query)
- [`src/app/invoices/_components/PartialDeliveryModal.helpers.ts`](src/app/invoices/_components/PartialDeliveryModal.helpers.ts:305) — extended `QuantityCap` type
- [`src/app/invoices/_components/PartialDeliveryModal.helpers.ts`](src/app/invoices/_components/PartialDeliveryModal.helpers.ts:362) — `computeQuantityCaps` accepts both single-map and dual-state shapes
- [`src/app/invoices/_components/PartialDeliveryModal.component.tsx`](src/app/invoices/_components/PartialDeliveryModal.component.tsx:165) — modal calls `fetchDeliveryStateForInvoice`
- [`src/app/invoices/_components/PartialDeliveryLineItemRow.tsx`](src/app/invoices/_components/PartialDeliveryLineItemRow.tsx:78) — renders side-by-side Delivered + Draft badges

## Companion Diagnostics

- `npx eslint src/app/invoices/_components/PartialDeliveryModal.helpers.ts --fix` → 0 errors
- `npx eslint src/app/invoices/_components/PartialDeliveryModal.component.tsx --fix` → 0 errors
- `npx eslint src/app/invoices/_components/PartialDeliveryLineItemRow.tsx --fix` → 0 errors
- `npx tsc -p ./tsconfig.json` → 0 errors
