# C72 — v8.0.2 — Mandatory Table Refresh on Mutation Actions (`revalidatePath` + `router.refresh()`)

## Domain

**Code AI / Mutation Action Architecture** — Server-action + client-router refresh contract.

## Date

2026-08-30

## Incident

EPIC-DATA-004 Part 2 surfaced an audit gap: every delivery-note / invoice / credit-note mutation action correctly calls `revalidatePath('/delivery-notes')` (or the relevant list path) on the SERVER side, but the CLIENT-side mutation handlers in the corresponding hooks (`useDeliveryNoteRowActions`, `useInvoicesPageData`, etc.) only called `router.push` after a 400-500ms grace period — they NEVER invoked `router.refresh()`. As a result:

1. The current route's Server-Side-Rendered (RSC) cache was NOT flushed before navigation.
2. If the user back-navigated to the source page (e.g. back from `/delivery-notes` to `/invoices`), TanStack table state would briefly render stale row snapshots.
3. The new `-P#` partial-delivery-suffixed note number wasn't guaranteed to be visible on the next render of the source invoice row.

## Root Cause

The Next.js App Router uses TWO separate caches:

1. **Server cache** — invalidated by `revalidatePath('/path')` inside server actions. This is the canonical signal that route data has changed.
2. **Client Router Cache** — a per-segment RSC payload cache that survives `router.push`/`router.back` navigation. `revalidatePath` does NOT automatically invalidate this cache; the user must explicitly call `router.refresh()` to force the client router to re-fetch the RSC payload.

The codebase had been relying on `revalidatePath` alone, which works for hard navigations (where the next page render re-fetches) but does NOT update the cache for the CURRENT page if the user back-navigates within the same SPA session.

## The Law (1-Sentence Imperative)

**Every client-side mutation handler that calls a server action which calls `revalidatePath` MUST also call `router.refresh()` BEFORE any `router.push`/`router.back`/`setTimeout` delay — `revalidatePath` invalidates the SERVER cache, `router.refresh()` invalidates the CLIENT router cache, and both are required for instant, cross-route consistency.**

## The Fix

### Server side (already correct)

```ts
// src/lib/actions/delivery-note-actions.ts:307
revalidatePath("/delivery-notes");
revalidatePath(`/invoices/view/${invoiceId}`);
```

### Client side (now mandatory)

```ts
// src/app/invoices/_components/delivery-note-actions.helpers.ts:121
// 🏛️ C72 — `router.refresh()` BEFORE `router.push` flushes the
// Server-Side-Rendered RSC cache for the current invoices page so
// any cached row snapshots are re-fetched from Firestore. Without
// it, back-navigation from `/delivery-notes` would briefly show
// stale invoice row data.
void router.refresh();
setTimeout(() => {
  router.push("/delivery-notes");
}, 400);
```

### Partial Delivery Modal refresh

The same `router.refresh()` contract was added to both `handleIssueFull` AND `handleIssuePartial` in [`src/app/invoices/_components/delivery-note-actions.helpers.ts`](src/app/invoices/_components/delivery-note-actions.helpers.ts:94). The `-P#` suffix added by EPIC-DATA-004 Part 1 must be visible on the invoice row immediately if the user back-navigates.

## Companion Refactors (EPIC-DATA-004 Part 2)

### Prior-Delivered Lookup (client-side Firestore)

```ts
// src/app/invoices/_components/PartialDeliveryModal.helpers.ts
export async function fetchDeliveredQuantitiesForInvoice(
  firestore: Firestore,
  invoiceId: string
): Promise<Record<string, number>> {
  /* ... */
}
```

### 100% Quantity Lock

```ts
// src/app/invoices/_components/PartialDeliveryModal.helpers.ts
export function computeQuantityCaps(
  lineItems: PartialDeliveryLineItem[],
  deliveredTotals: Record<string, number>
): Record<string, QuantityCap> {
  /* ... */
}
```

The modal renders `<Input disabled={locked} />` on rows whose prior-delivered total already meets/exceeds the invoiced quantity, with a "100% Delivered" badge and an amber "Remaining N" subtext for partial caps.

### Draft Warning Banner

```ts
// src/app/invoices/_components/PartialDeliveryModal.helpers.ts
export async function fetchDraftDeliveryNotesForInvoice(
  firestore: Firestore,
  invoiceId: string
): Promise<DraftDeliveryNoteSummary[]> {
  /* ... */
}
```

The banner renders ABOVE the line-item table when the invoice has 1+ DRAFT delivery notes pending review, with deep-links to each draft's `/delivery-notes/view/${id}` page.

### PDF Outstanding Items Block

[`src/app/documents/layouts/pdf/DeliveryNoteOutstandingItemsBlock.tsx`](src/app/documents/layouts/pdf/DeliveryNoteOutstandingItemsBlock.tsx:1) — NEW R3 sub-component rendered EXCLUSIVELY for PARTIAL delivery notes. Lists the per-line items whose `quantity_delivered < quantity_invoiced` plus the institutional disclaimer "Items listed below remain outstanding on Source Invoice [Invoice-No] and are NOT included in this physical delivery."

The PDF's `Type:` cell now displays `PARTIAL (-P#)` for partial deliveries (previously just `PARTIAL`), making the printed artefact self-describing without lookup.

## Files Affected

- [`src/app/invoices/_components/delivery-note-actions.helpers.ts`](src/app/invoices/_components/delivery-note-actions.helpers.ts:94) — `router.refresh()` added to both `handleIssueFull` and `handleIssuePartial`.
- [`src/app/invoices/_components/PartialDeliveryModal.component.tsx`](src/app/invoices/_components/PartialDeliveryModal.component.tsx:1) — `caps` state, `existingDrafts` state, draft warning banner JSX, lock badge + remaining subtext, disabled input on locked rows.
- [`src/app/invoices/_components/PartialDeliveryModal.helpers.ts`](src/app/invoices/_components/PartialDeliveryModal.helpers.ts:1) — `fetchDeliveredQuantitiesForInvoice`, `fetchDraftDeliveryNotesForInvoice`, `computeQuantityCaps`, `QuantityCap`, `DraftDeliveryNoteSummary` types.
- [`src/app/documents/layouts/pdf/DeliveryNoteLayout.pdf.tsx`](src/app/documents/layouts/pdf/DeliveryNoteLayout.pdf.tsx:217) — `typeLabelWithSuffix` (`PARTIAL (-P#)`) wired into header; `<DeliveryNoteOutstandingItemsBlock />` rendered between the quantities table and the signature pod (PARTIAL only).
- [`src/app/documents/layouts/pdf/DeliveryNoteOutstandingItemsBlock.tsx`](src/app/documents/layouts/pdf/DeliveryNoteOutstandingItemsBlock.tsx:1) — NEW R3 sub-component.

## Companion Diagnostics

- `npx eslint src/app/invoices/_components/delivery-note-actions.helpers.ts --fix` → 0 errors.
- `npx eslint src/app/invoices/_components/PartialDeliveryModal.component.tsx --fix` → 0 errors.
- `npx eslint src/app/invoices/_components/PartialDeliveryModal.helpers.ts --fix` → 0 errors.
- `npx eslint src/app/documents/layouts/pdf/DeliveryNoteLayout.pdf.tsx --fix` → 0 errors.
- `npx eslint src/app/documents/layouts/pdf/DeliveryNoteOutstandingItemsBlock.tsx --fix` → 0 errors.
- `npx tsc -p ./tsconfig.json` → 0 errors.
