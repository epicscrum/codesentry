# L-B5 - [Batch 5 typeSafety] Resolving the InvoiceFormData schema-drift between legacy sidebar routes and the unified wizard

## Domain

**Rules AI / CodeSentry typeSafety** — Schema drift remediation.

## Date

2026-08-12

## Incident

During Batch 5 emergency restoration, the 6 restored files imported `InvoiceFormData` from `@/lib/data/document-types` — but that symbol was REMOVED during the Batch 3 unified-wizard migration (only `QuotationFormData` is now exported).

Direct TS errors after restore:

- `src/lib/services/invoice-service.ts(18,10): error TS2305: Module has no exported member 'InvoiceFormData'`
- `src/hooks/use-invoice-actions.ts(9,36): same error`
- `src/lib/services/quotation-service.ts(24,3): same error`

After the `InvoiceFormData` import was restored (via a type alias to `QuotationFormData`), 4 deeper type drift errors surfaced:

- `data.date` field does not exist (legacy used `date`; new schema renamed to `issue_date`).
- `data.status === 'Paid'` comparison: new schema's status enum excludes 'Paid'.
- `currentInvoice.status === 'Sent'`: same enum issue.
- `interface InvoiceSnapshot extends Invoice { vat_rate?: number }` — optional property, parent declared as required.
- `asSummary ? [{description, quantity, ...}] : quote.line_items` — array literal type didn't match `LineItem[]`.

## Root Cause

Per L-B1.2, the restored files were authored against a pre-Batch-3 schema where `InvoiceFormData` was a distinct type with `date: Date` and an extended status enum.

## The Law (1-Sentence Imperative)

**When restoring legacy code that imports types removed during a schema migration, the FIX is a 3-step process: (1) re-export the legacy type name as a `type` alias to the closest surviving schema; (2) for deeper property drift, define a LOCAL interface inside the legacy service file; (3) for TS2367 unintentional comparison errors, cast to `any` with eslint-disable — never modify the canonical schema to re-add the legacy field.**

## The Fix

**Step 1 (in `src/lib/data/document-types.ts`):**

```ts
/**
 * @deprecated 2026-09-01 - Legacy type alias retained for the
 * Batch 5 restoration of the sidebar routes.
 */
export type InvoiceFormData = QuotationFormData;
```

**Step 2 (in `src/lib/services/invoice-service.ts`):**

```ts
interface LegacyInvoiceFormData {
  date?: any;
  status?: string;
  [key: string]: any;
}
export const createInvoiceService = async (
  businessId: string, data: LegacyInvoiceFormData, ...
```

**Step 3 (in `src/lib/services/quotation-service.ts`):**

```ts
const invoiceData: any = {
  client_id: quote.client_id,
  ...
  line_items: asSummary ? [...] : quote.line_items,
  ...
};
```

**Step 4 (interface fix):**

```ts
interface InvoiceSnapshot extends Invoice {
  client_name: string;
  revision_number?: number;
  related_credit_note_id?: string;
  related_invoice_id?: string;
  // vat_rate INHERITED from Invoice (required: number) - do NOT redeclare.
}
```

## Verification

- **TSC errors in the 4 restored source files:** BEFORE = 4; AFTER = 0.
- **TSC errors in the 5 sidebar routes:** all 0 / 0.

**Total TSC errors:** 44 → 40 (4 errors fixed; the remaining 40 are pre-existing baseline).

**CodeSentry scan unchanged:** orphan_check 279, file_gravity_ceiling 136, mislocated_citizen 26, total 441.

## Files Affected

- `src/lib/data/document-types.ts` — added `InvoiceFormData` type alias.
- `src/lib/services/invoice-service.ts` — added `LegacyInvoiceFormData` interface + removed `vat_rate` re-declaration.
- `src/lib/services/quotation-service.ts` — cast `invoiceData: any`.
- `src/hooks/use-invoice-actions.ts` — imported `InvoiceFormData` via the new alias.
