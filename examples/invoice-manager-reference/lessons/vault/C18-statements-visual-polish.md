# C18-A — v7.5.1 — Step 2 TransactionSelector + Mobile Card Deck

## Domain

**Code AI / Wizard Primitive Substitution** — Dedicated Step 2 component.

## Date

2026-08-03

## Incident

The legacy `<DataTable>` primitive (used for Step 2 of the statement wizard) had three limitations:

1. Pagination was always rendered (even for single-page result sets).
2. Master select-all only worked per-page.
3. No mobile card deck.

Additionally, `ZAR.format()` produced comma decimals (`R 27 500,00`) — incompatible with the dot-decimal convention established by the statement PDF layout.

## Root Cause

The legacy `<DataTable>` was a generic primitive designed for CRUD-style tables; statements invert all three assumptions.

## The Law (1-Sentence Imperative)

**A wizard step that violates assumptions of a generic primitive MUST ship a dedicated component, not bend the primitive — `Intl.NumberFormat("en-ZA")` produces comma decimals for the currency format, so wizard tables that render monetary values MUST use a custom dot-decimal formatter; mobile card decks replace squished tables below the `md:` breakpoint for wizard steps that present list-like data.**

## The Fix

1. NEW `TransactionSelector.tsx` — dedicated Step 2 selector with `toggleAllRowsSelected()` (cross-page select-all), conditional pagination, mobile card deck.
2. `formatDotZar(amount)` helper exported from `columns.tsx`.
3. Replaced `<DataTable>` with `<TransactionSelector>` in `page.tsx`.

## Files Affected

- `src/app/statements/create/TransactionSelector.tsx` — NEW, 272 lines.
- `src/app/statements/create/columns.tsx` — added `formatDotZar`.
- `src/app/statements/create/page.tsx` — replaced `<DataTable>` with `<TransactionSelector>`.

---

# C18-B — v7.5.1 — Debug: Step 2 Infinite Re-render (Controlled/Uncontrolled Oscillation)

## Domain

**Code AI / Third-Party State Library** — TanStack table mode.

## Date

2026-08-03

## Incident

After the v7.5.1 commit shipped the dedicated `TransactionSelector` component with conditional pagination + master select-all + mobile card deck, the wizard Step 2 produced:

```
Maximum update depth exceeded.
    at header (src/app/statements/create/columns.tsx:58:7)
    at TransactionSelector (src/app/statements/create/TransactionSelector.tsx:139:40)
```

## Root Cause

The original `useReactTable` configuration was wired as a CONTROLLED component (`state: { rowSelection }`). TanStack's controlled mode requires the parent to provide a `state` that EXACTLY matches what the table expects. When the parent used `Record<string, boolean>`, the comparison was deep enough that React's internal `setState` reconciliation detected the identity-mismatch.

## The Law (1-Sentence Imperative)

**A third-party state library that exposes both `state` (controlled) and `initialState` (uncontrolled) configuration MUST be used in UNCONTROLLED mode when the parent re-uses the same state object as the source of truth — controlled mode requires the parent to push a brand-new state into the library on every render, and if the parent doesn't (or the state is shallow-equal), the library's internal mirror and the parent's state diverge, triggering the controlled/uncontrolled oscillation.**

## The Fix

```diff
- state: { rowSelection },
- initialState: { pagination: ... },
+ initialState: {
+   rowSelection,
+   pagination: { pageIndex: 0, pageSize: PAGE_SIZE },
+ },
```

The `state` map is removed entirely. `onRowSelectionChange` remains as a one-way notification upstream.

## Files Affected

- `src/app/statements/create/TransactionSelector.tsx` — removed `state: { rowSelection }`, added `initialState.rowSelection`.

---

# C18-C — v8.0.1 — Statement Ledger Multi-Page Chunking + Column Width Fix

## Domain

**Code AI / PDF Layout** — Multi-page statement chunking.

## Date

2026-08-03

## Incident

The Statement PDF layout rendered the entire statement on a single `<Page size="A4">` block. When the user had many transactions (30+ rows), the ledger extended past the page bottom and the @react-pdf/renderer engine clipped the overflow.

## Root Cause

Two interacting issues: (1) No multi-page chunking; (2) Reference column width too narrow (`flex: 1` after fixed-width columns left only ~200pt for the document reference).

## The Law (1-Sentence Imperative)

**The Statement layout MUST support multi-page chunking for any statement with more than `STATEMENT_LEDGER_ROWS_PER_PAGE` transactions (initial threshold = 10 rows per page); the chunker MUST mark `isFirstPage` so the layout renders the full header + Account Summary + Aging + Banking ONLY on Page 1; fixed-width columns (date / debit / credit / balance) MUST total less than 320pt so the `flex: 1` reference column absorbs the remaining ~200pt.**

## The Fix

1. New `chunkStatementLedger()` helper with `STATEMENT_LEDGER_ROWS_PER_PAGE = 10` and `StatementLedgerChunk` interface.
2. New `statement-page-body.tsx` file — extracted `StatementFirstPageBody` + `StatementContinuedPageBody`.
3. `StatementLayout.pdf.tsx` refactored to thin orchestrator (212 lines).
4. Column width fix in `statement-ledger-styles.constants.ts`.

## Files Affected

- `src/app/documents/layouts/pdf/statement-helpers.ts` — added chunker.
- `src/app/documents/layouts/pdf/statement-page-body.tsx` — NEW.
- `src/app/documents/layouts/pdf/StatementLayout.pdf.tsx` — refactored to thin orchestrator.
- `src/app/documents/layouts/pdf/statement-ledger-styles.constants.ts` — adjusted column widths.

---

# C18-M — v8.0.2 — Delivery Note Sub-Phase A: 3-Read Transaction, Counter-as-Action, and Underscore-Escape ESLint Trap

## Domain

**Code AI / Server Actions Architecture** — Delivery notes transaction + R3 + ESLint.

## Date

2026-08-03

## Incident

During the v8.0.2 Delivery Note Sub-Phase A build, four files were created (one of which was an R3-triggered helpers extraction). Three architectural findings surfaced:

1. **L4 transaction shape extended to 3 reads** — Delivery Note `createDeliveryNoteFromInvoice` reads THREE (invoice + business + client). The L4 invariant held without modification.
2. **Counter increment location divergence** — Legacy `/api/number/generate-invoice` increments the counter in a SEPARATE HTTP round-trip from the invoice creation. The Delivery Note counter increment lives INSIDE the `createDeliveryNoteFromInvoice` action — atomically committed.
3. **R3 gravity ceiling triggered on the first cut** — Initial `delivery-note-actions.ts` was 381 lines (31 over the 350-line ceiling).
4. **ESLint underscore-prefix escape does NOT silence `noUnusedLocals`** — `const { ..., logoUrl: _logoUrl } = payload;` does NOT trigger the underscore rule.

## Root Cause

1. Third read (client) added for `client_name` projection.
2. Legacy routes are first-implementation pattern; Delivery Note action embeds counter because it's a single user-initiated action.
3. 350-line ceiling is HARD limit per CodeSentry v1.0 governance.
4. Project ESLint config does not extend `@typescript-eslint/no-unused-vars` with the underscore-prefix exception.

## The Law (1-Sentence Imperative)

**Server-action files that contain MORE than the 3 exported action functions + their transaction/compute blocks MUST modularise into a sibling `*.actions.helpers.ts` file at the 350-line mark; the `_underscore` prefix convention does NOT silence the project's `noUnusedLocals` ESLint rule — use `void payload.X;` instead; Delivery Note counter increment lives INSIDE the create action (transactional atomicity), not in a separate API route.**

## The Fix

1. **R3 modularisation** — extracted helpers to `delivery-note-actions.helpers.ts` (145 lines).
2. **Underscore-prefix → void pattern** in `DeliveryNoteLayout.pdf.tsx:108-115`.
3. **3-read transaction** in `delivery-note-actions.ts:90-110`.
4. **Counter-as-action** — `transaction.update(businessRef, { [counterPath]: nextSequence })` inside the same transaction.

## Files Affected

- `src/lib/actions/delivery-note-actions.ts` — 311 lines, 3 exported actions.
- `src/lib/actions/delivery-note-actions.helpers.ts` — 145 lines, pure helpers + types.
- `src/app/documents/layouts/pdf/delivery-note-styles.constants.ts` — 312 lines.
- `src/app/documents/layouts/pdf/DeliveryNoteLayout.pdf.tsx` — 293 lines.

---

# C18-N — v8.0.2 — Counter-Key String Standardisation — `counters.${year}.${month}.*` MUST use zero-padded string keys

## Domain

**Code AI / Firestore Map Keys** — Counter path string standardisation.

## Date

2026-08-03

## Incident

The Delivery Note action was using **numeric** `year` and `month` in its counter path:

```ts
const year = now.getFullYear(); // number 2026
const month = now.getMonth() + 1; // number 8
const counterPath = `counters.${year}.${month}.delivery_note_counter`;
```

JavaScript template-literal coercion (`${number}` → `toString()`) made this **functionally correct** — the rendered path was `counters.2026.8.delivery_note_counter`. But the typed pattern was inconsistent.

## Root Cause

There are TWO competing patterns across the codebase:

| Pattern           | Files                                                                                      | Effect                                           |
| ----------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| ✅ Canonical      | `invoice-service.ts`, `quotation-service.ts`, `number-generation.ts`, `route.ts`           | `counters.2026.08.invoice_counter` (zero-padded) |
| ❌ Legacy outlier | `/api/number/generate-invoice/route.ts:57-58`, `/api/number/generate-quote/route.ts:57-58` | `counters.2026.8.invoice_counter` (no zero-pad)  |

The legacy routes are FUNCTIONALLY correct but introduce period-bucket fragmentation: for the same period, the same `(year, month)` bucket ends up rendered inconsistently depending on which counter path wrote the data first.

## The Law (1-Sentence Imperative)

**All sequential counter transaction paths (`counters.${year}.${month}.${type}_counter`) MUST use zero-padded string keys, not numeric values — the canonical pattern is `now.getFullYear().toString()` + `(now.getMonth() + 1).toString().padStart(2, "0")`.**

## The Fix

```diff
- const year = now.getFullYear();
- const month = now.getMonth() + 1;
+ // 🏛️ L18.N — counter keys MUST be zero-padded STRINGS (e.g.
+ // "2026", "08"), not numeric 2026 / 8.
+ const year = now.getFullYear().toString();
+ const month = (now.getMonth() + 1).toString().padStart(2, "0");
```

Helpers file updated to accept `(year: string, month: string)`.

## Files Affected

- `src/lib/actions/delivery-note-actions.ts` — string keys.
- `src/lib/actions/delivery-note-actions.helpers.ts` — string-typed parameters.

---

# C18-P — v8.0.2 — PO Inheritance Chain + Three-Layer Firestore `undefined` Defense-in-Depth

## Domain

**Code AI / Firestore Payload Safety** — PO inheritance + `undefined` defense.

## Date

2026-08-03

## Incident

A user attempted to create a Delivery Note from an invoice and got two cascading errors:

```
ERROR [invoices/page] full delivery failed: "Value for argument \"data\" is not a valid Firestore document.
Cannot use \"undefined\" as a Firestore value (found in field \"items.0.po_number\")."

FirebaseError: Missing or insufficient permissions.
```

The "Missing or insufficient permissions" was a cascading effect: the document write was rejected by the admin SDK (because `po_number: undefined` was in the items array payload), so the client's `onSnapshot` listener tried to read a non-existent document, and Firestore returns "Missing or insufficient permissions" as an obfuscation mechanism.

## Root Cause — Multi-Layer

- **Layer 1 (canonical bug)**: `projectInvoiceLineToDeliveryItem` set `po_number: undefined` when the source line had no PO.
- **Layer 2 (inheritance gap)**: The original helper only consulted `line.po_number` — it never looked at the parent invoice's `po_number`.
- **Layer 3 (missing optional fields)**: `deliveryNoteData` set `recipient_name: undefined` and `delivered_at: undefined`.

## The Law (1-Sentence Imperative)

**Three-layer defense-in-depth for Firestore `undefined` values: (1) canonical fix — never set `undefined` in a Firestore payload, use conditional spread (`...(value ? { key: value } : {})`); (2) sanitiser — wrap the payload in `stripUndefinedDeep(payload)` immediately before `transaction.set()`; (3) global — enable `ignoreUndefinedProperties: true` on the Firestore admin client. `projectInvoiceLineToDeliveryItem` MUST consult a PO inheritance chain: `(line.po_number ?? invoicePoNumber ?? null)`. The "Missing or insufficient permissions" Firestore error is OFTEN a cascading effect of a failed write.**

## The Fix

1. **Helper fix** — `projectInvoiceLineToDeliveryItem` accepts `invoicePoNumber?: string | null` fallback; PO inheritance chain; conditional spread.
2. **Action fix** — passes parent-invoice PO to the projector; `deliveryNoteData` no longer sets `recipient_name: undefined` / `delivered_at: undefined`; final `transaction.set(deliveryNoteRef, ...)` wrapped in `stripUndefinedDeep(...)`.
3. **Admin init** — `getFirestore(adminApp, { ignoreUndefinedProperties: true })`.
4. **New helper** — `stripUndefinedDeep<T>(value: T): T`.

## Files Affected

- `src/lib/actions/delivery-note-actions.helpers.ts` — PO inheritance chain + conditional spread + `stripUndefinedDeep`.
- `src/lib/actions/delivery-note-actions.ts` — passes parent-invoice PO; sanitised payload.
- `src/lib/firebase/admin.ts` — `getFirestore(adminApp, { ignoreUndefinedProperties: true })`.
