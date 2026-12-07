# C18-Q — v8.0.2 — Read-Only View Route Parity: `view/[id]/page.tsx` MUST Exist Before Wiring a Preview Row Action

## Domain

**Code AI / Routing Discipline** — View route parity.

## Date

2026-08-04

## Incident

After Sub-Phase B landed, a user successfully created a Delivery Note from an invoice and saw it appear in the new delivery-notes data table. Clicking the **Preview** row action hit the URL `localhost:3001/delivery-notes/view/HkioOVZjuZCgKuUohIAT` and got a 404.

## Root Cause

Sub-Phase A created the `DeliveryNoteLayout.pdf.tsx` and the schemas. Sub-Phase B created the landing page ([`src/app/delivery-notes/page.tsx`](src/app/delivery-notes/page.tsx:1)) and wired the **Preview** row action to a `href: (row) => /delivery-notes/view/${row.id}` URL. The `view/[id]/page.tsx` Next.js route was never created.

## The Law (1-Sentence Imperative)

**For every `href: (row) => /[docType]/view/${row.id}` in a DataTableEngine `documentNumberHref`, the corresponding `src/app/[docType]/view/[id]/page.tsx` route MUST exist — wiring a row action to a URL without a route handler is a silent bug. Landing page wiring sequence: schema → server actions → PDF layout → landing page + view route IN THE SAME SUB-PHASE → row actions + status resolver.**

## The Fix

1. NEW `src/app/delivery-notes/view/[id]/page.tsx` — 217 lines, Next.js route handler.
2. NEW `src/app/delivery-notes/view/[id]/_components/delivery-note-view-payload.helpers.ts` — pure structural projection helpers.

## Files Affected

- `src/app/delivery-notes/view/[id]/page.tsx` — NEW.
- `src/app/delivery-notes/view/[id]/_components/delivery-note-view-payload.helpers.ts` — NEW.

---

# C18-R — v8.0.2 — UniversalDocumentPreview Routing for Delivery Notes + R3 Cascade Extraction

## Domain

**Code AI / Engine Branch Extension** — New document type routing.

## Date

2026-08-04

## Incident

Sub-Phase B wired the Delivery Note `view/[id]/page.tsx` route handler (L18.Q) using `@react-pdf/renderer`'s raw `<PDFViewer>` for in-browser preview. The route loaded correctly, but two residual issues remained:

1. The `/delivery-notes` landing page header title was missing (no entry in `app-shell.tsx` route-title map).
2. The Delivery Note preview was rendered as a raw browser iframe (the `PDFViewer` iframe + browser PDF toolbar) instead of using the unified `UniversalDocumentPreview` canvas.

## Root Cause

`app-shell.tsx:deriveCurrentTitle` had no entry for `/delivery-notes`. `00-WizardPreview.component.tsx` had a `STATEMENT TOPOLOGY BYPASS` pattern but **no `DELIVERY NOTE` recognition**.

## The Law (1-Sentence Imperative)

**Every new document type added to the institution MUST extend the `PrintableDocument.docLabel` union and register a topology bypass in `00-WizardPreview.component.tsx`; every new route MUST add an entry to `app-shell.tsx:deriveCurrentTitle` route map; `UniversalDocumentPreview` is the CANONICAL preview surface for all institutional document types — never use a raw `<PDFViewer>` directly.**

## The Fix

1. `app-shell.tsx:98` — added `/delivery-notes` route map entry.
2. `document-types.ts:574` — `docLabel` union extended with `"DELIVERY NOTE"`.
3. `00-WizardPreview.component.tsx` — added `isDeliveryNote` branch + extracted `DeliveryNoteToolbar.tsx` + `StatementToolbar.tsx`.
4. `src/app/delivery-notes/view/[id]/page.tsx` — replaced `<PDFViewer>` with `<UniversalDocumentPreview>`.

## Files Affected

- `src/app/app-shell.tsx` — `/delivery-notes` route map entry.
- `src/lib/data/document-types.ts` — `docLabel` union extended.
- `src/components/unified-wizard/shared/preview/00-WizardPreview.component.tsx` — engine extension.
- `src/components/unified-wizard/shared/preview/DeliveryNoteToolbar.tsx` — NEW, 106 lines.
- `src/components/unified-wizard/shared/preview/StatementToolbar.tsx` — NEW, 98 lines (R3 cascade).
- `src/app/delivery-notes/view/[id]/page.tsx` — UniversalDocumentPreview.

---

# C18-S — v8.0.2 — `displayDate: Date` vs `string` Split Between DataTableEngine and UniversalDocumentPreview

## Domain

**Code AI / Two-Engine Context Type Split** — displayDate typing.

## Date

2026-08-04

## Incident

After L18.R routed Delivery Notes through `UniversalDocumentPreview`, the IDE surfaced a TS2322 error:

```
TS2322: Type '{ ... displayDate: Date; ... }' is not assignable to type 'PdfDocumentProps'.
The types of 'document.displayDate' are incompatible between these types.
Type 'Date' is not assignable to type 'string'.
```

## Root Cause

The institution has **two engine contexts** that consume the same conceptual "delivery note" payload shape but with different `displayDate` types:

1. `DataTableEngine` (landing page) — uses `displayDate: Date` because the engine's date sorter + card formatter need a Date instance.
2. `UniversalDocumentPreview` (PDF engine) — uses `displayDate: string` (YYYY-MM-DD) because the `@react-pdf/renderer` layout reads the formatted string directly.

## The Law (1-Sentence Imperative)

**`displayDate` has a type-system split between the two engine contexts — `DataTableEngine` (landing page) uses `displayDate: Date`, `UniversalDocumentPreview` (PDF engine) uses `displayDate: string` (YYYY-MM-DD); a read-only view route that wires a single record to BOTH engines needs TWO different projection helpers (one Date for the DataTableEngine row, one string for the PDF payload). The canonical PDF-engine `displayDate` string is `new Date().toISOString().split("T")[0]`.**

## The Fix

```diff
-  displayDate: DateGuard.asDate(note.delivery_date) ?? new Date(),
+  displayDate: (DateGuard.asDate(note.delivery_date) ?? new Date())
+    .toISOString()
+    .split("T")[0],
```

## Files Affected

- `src/app/delivery-notes/view/[id]/_components/delivery-note-view-payload.helpers.ts` — `displayDate` string conversion.

---

# C18-T — v8.0.2 — `PrintableBusiness` Boilerplate Fields for Non-Financial Document Types

## Domain

**Code AI / Type Contract Boilerplate** — Empty-string convention.

## Date

2026-08-05

## Incident

After L18.S, the IDE surfaced a second TS2322 error:

```
TS2322: Type '{ ... business: DeliveryNoteBusinessShape; ... }' is not assignable to type 'PdfDocumentProps'.
Types of property 'business' are incompatible.
Type 'DeliveryNoteBusinessShape' is missing the following properties from type 'PrintableBusiness':
  content_payment_terms, content_validity, content_disclaimers, content_scope_of_work
```

## Root Cause

`PrintableBusiness` is the institutional "view model" interface for ALL document types feeding the `UniversalDocumentPreview` engine. It carries BOTH institutional-relevant fields AND 4 "boilerplate" fields (`content_payment_terms`, `content_validity`, `content_disclaimers`, `content_scope_of_work`) that are populated by the wizard compiler for INVOICES + QUOTATIONS + CREDIT NOTES.

## The Law (1-Sentence Imperative)

**`PrintableBusiness` (the view-model interface consumed by `UniversalDocumentPreview` / `PdfDocumentProps`) requires 4 boilerplate fields that the layout MAY OR MAY NOT render — non-financial document types (Statements, Delivery Notes, future Remittance / Pro-Forma) MUST populate these fields as empty strings (`""`) to satisfy the type contract. The empty-string convention is the institutional pattern.**

## The Fix

```diff
+    // 🏛️ L18.T — PrintableBusiness boilerplate fields. Delivery Notes
+    // are non-financial (no banking, no terms) so these strings are
+    // always empty for delivery-note payloads.
+    content_payment_terms: "",
+    content_validity: "",
+    content_disclaimers: "",
+    content_scope_of_work: "",
```

## Files Affected

- `src/app/delivery-notes/view/[id]/_components/delivery-note-view-payload.helpers.ts` — `projectBusinessShape` boilerplate fields.

---

# C18-V — v8.0.2 — DataTableEngine `OptionalColumn.href` Extension + LINKED INVOICE Cell Pattern

## Domain

**Code AI / Engine Cell Pattern Extension** — OptionalColumn.href.

## Date

2026-08-05

## Incident

After Sub-Phase C shipped, the `/delivery-notes` landing table rendered the LINKED INVOICE column as the raw Firestore value stripped of the `Inv-` prefix (e.g. `2026-08-002` instead of `Inv-2026-08-002`), AND the cell was rendered as a plain `<span>` (not clickable).

## Root Cause

1. The L18.U resolver stripped the prefix (mirroring the credit-notes sub-text pattern).
2. The `DataTableEngineConfig.optionalColumns` interface at `DataTableEngine.component.tsx:73-77` only had `id`, `header`, `resolver: (row: TData) => string` — no `href` resolver hook.

## The Law (1-Sentence Imperative)

**Every `DataTableEngineConfig.optionalColumns` entry MAY declare an optional `href: (row: TData) => string | undefined` resolver — when present, the engine renders the cell as a clickable Next.js `<Link>`; when omitted, the engine renders the cell as a plain `<span>`. Do NOT strip institutional prefixes in column resolvers — pass the raw Firestore value through unchanged.**

## The Fix

1. `DataTableEngine.component.tsx:73` — `OptionalColumn.href?: (row) => string | undefined` added.
2. `DataTableEngine.columns-part.tsx:231` — cell renderer branches on `href`.
3. `delivery-notes-page-config.helpers.ts` — resolver preserves `Inv-YYYY-MM-NNN`; new `href` resolver.

## Files Affected

- `src/components/ui/DataTableEngine.component.tsx` — `OptionalColumn.href` added.
- `src/components/ui/parts/DataTableEngine.columns-part.tsx` — cell renderer branches.
- `src/app/delivery-notes/_components/delivery-notes-page-config.helpers.ts` — resolver + href.

---

# C18-X — v8.0.2 — `??` (Nullish Coalescing) vs `||` (Logical OR) for Empty-String Fall-Through in Fallback Chains

## Domain

**Code AI / Fallback Chain Semantics** — `??` vs `||`.

## Date

2026-08-05

## Incident

A user reported that the `client_name` field in newly-created delivery notes was being persisted as an empty string `""` in Firestore. The L18.U audit had concluded that the client_name fallback chain was "already correct" — yet Firestore persisted `""`.

## Root Cause

The `??` (nullish coalescing) operator only falls through on `null` or `undefined` — NOT on empty strings. The `Client` schema declares `display_name: SafeString` where `SafeString` defaults to `""`. So when a user creates a client but never fills in `display_name`, the persisted Firestore document has `display_name: ""`.

## The Law (1-Sentence Imperative)

**`??` does NOT fall through empty strings — for "find the first non-empty value" fallback chains, use `||` instead; the `??` operator is reserved for `null`/`undefined` defaults where empty strings / zeros are valid values. Empty-string persistence is ALWAYS a `??` bug in a fallback chain where the upstream field is a `SafeString` or other `string().optional()` schema field.**

## The Fix

```diff
-      const clientName =
-        clientData?.display_name ??
-        clientData?.client_name ??
-        invoiceRecord.client_name ??
-        "Unknown Client";
+      const clientName =
+        clientData?.display_name ||
+        clientData?.client_name ||
+        invoiceRecord.client_name ||
+        "Unknown Client";
```

## Files Affected

- `src/lib/actions/delivery-note-actions.ts` — `clientName` fallback chain changed from `??` to `||`.

---

# C18-Z — v8.0.2 — Partial Delivery Modal: Data Population, Bounds Enforcement & R3 Cascade

## Domain

**Code AI / Modal Data Flow** — Partial delivery modal.

## Date

2026-08-05

## Incident

The PartialDeliveryModal rendered with no line items — the input table was empty. Four issues:

1. Data population: row snapshot from DataTableEngine doesn't include `line_items`.
2. Bounds enforcement: quantity inputs were unconstrained.
3. Server-side partial projection: items where `quantity_delivered === 0` persisted.
4. PDF layout: TYPE row showed "PARTIAL" but QTY DELIVERED column missing partial highlighting.

## Root Cause

The DataTableEngine row snapshot does NOT include `line_items` (only columns). The page maps `deliveryModalState.invoice.line_items ?? []` which is always `[]`.

## The Law (1-Sentence Imperative)

**The DataTableEngine row snapshot does NOT include `line_items` — modals/panels that need the full line-items list MUST fall back to a direct Firestore `getDoc` of the source document on mount; quantity bounds enforcement is a `useEffect` + `onChange` + `min`/`max` triple defence (HTML attributes are necessary but not sufficient); server-side partial projection MUST filter `quantity_delivered === 0`.**

## The Fix

1. PartialDeliveryModal data population (normalise + fallback fetch).
2. Line-item table render (DESCRIPTION + QTY INVOICED + QTY TO DELIVER).
3. Server-side partial projection with `.filter((item) => item.quantity_delivered > 0)`.
4. PDF layout QTY DELIVERED bold on partial.
5. R3 cascade — extract modal helpers to `PartialDeliveryModal.helpers.ts`.

## Files Affected

- `src/app/invoices/_components/PartialDeliveryModal.component.tsx` — 415 → 310 lines.
- `src/app/invoices/page.tsx` — call site updated.
- `src/lib/actions/delivery-note-actions.ts` — `.filter((item) => item.quantity_delivered > 0)`.
- `src/app/documents/layouts/pdf/DeliveryNoteQuantitiesTable.tsx` — QTY DELIVERED bold.
- `src/app/invoices/_components/PartialDeliveryModal.helpers.ts` — NEW R3 cascade.
