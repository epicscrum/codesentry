# C70 — v8.1.0 — PDF Engine Data Hierarchy, Immutability Model & VAT Decimal Contract

> **[DOCUMENTATION_TASK: Documents Gem]**
>
> This lesson is canonical reference material for the Documents Gem —
> any new wizard compiler or view-page projection helper MUST
> conform to the three-tier resolution order documented here.

## Domain

**Code AI / PDF Engine Architecture** — View-model projection, snapshot vs. dynamic fallback, and the immutable-decimal VAT contract.

## Date

2026-08-28

## Incident

EPIC-PDF-001 Part 2 surfaced three structurally-related defects during the staging preview path:

1. **VAT display regression**: The wizard staging preview rendered `VAT (1500%)` instead of `VAT (15%)`.
2. **Logo / Banking / Client-Contact fields dropped on staging preview**: `DocumentStagingPreview.component.tsx` projected a partial `business` object that omitted `logo_url`, `bank_*`, `client_email`, `client_address_city`, `client_address_postal_code`, and `business_contact_person`.
3. **No institutional contract for "what survives when the business edits its profile"**: Engineers had no documented answer to whether historical documents persist static snapshots of org state at issuance.

## Root Cause

There are **two distinct VAT contracts** in the codebase, both called `vat_percentage`:

| Caller                             | File                                                                                                                                                                                                                                           | Stored value    | Layout contract                                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------ |
| Wizard compilers (canonical, L9)   | [`00-InvoiceDataCompiler.ts:168-171`](src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts:168), [`00-statement-data-compiler.ts:174`](src/components/documents/statements/wizard/steps/00-statement-data-compiler.ts:174) | decimal `0.15`  | `× 100` at render time → `15%`                         |
| Wizard staging preview (regressed) | [`DocumentStagingPreview.component.tsx:124`](src/components/unified-wizard/shared/steps/document/DocumentStagingPreview.component.tsx:124)                                                                                                     | percentage `15` | already percent — layout multiplies again → `1500%` 🔴 |

There are **also two distinct snapshot models** in flight:

| Surface                            | Model                                                                      | Source                                                      |
| ---------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------- |
| View pages (`/invoices/view/[id]`) | **Live read** — PDF pulls current business + client record on every render | `compileInvoicePreviewPayload` runs at request time         |
| Wizard staging preview             | **Live read** — same compiler pipeline, but uses in-flight form values     | `compileInvoicePreviewPayload` inside the wizard controller |

**There is NO static-snapshot persistence.** The institution's historical documents do NOT carry frozen copies of `business_name`, `banking_details`, or `vat_number` at issuance. A business that updates its CIPC registration number today will see that change reflected on PDF renders of invoices issued years ago. This is intentional (reduces storage, mirrors a real-world invoice that reprints with current letterhead) but must be documented.

## The Law (1-Sentence Imperative)

**`PrintableBusiness.vat_percentage` is the canonical decimal VAT rate (e.g. `0.15`) — the PDF renderer MUST multiply by 100 at the display boundary; the wizard compiler MUST emit `vat_percentage = formData.vat_rate ?? 0.15` (the raw decimal, NOT `× 100`); historical documents are LIVE-RENDER (no business-state snapshot) — when the user edits the org profile, all subsequently-viewed PDFs of prior documents reflect the new state, and view-page projection helpers MUST recompute the `business` payload from the live `businesses/{businessId}` Firestore doc at request time.**

## The Fix

### Three-tier resolution order (Document Static Snapshot → Client Overrides → Organization Defaults)

```
┌──────────────────────────────────────────────────────────────────┐
│  TIER 1 — Document Static Snapshot (line_items, subtotal,        │
│            vat_amount, grand_total, docNumber, dates, status)     │
│            Persisted on the source Firestore doc. IMMUTABLE.      │
│            These values must NEVER be recomputed from the         │
│            business or client record at PDF render time.          │
└──────────────────────────────────────────────────────────────────┘
                                │ when missing,
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  TIER 2 — Client Overrides (matchedClient.*)                     │
│            Looked up by `formData.client_id` against the          │
│            `clients/{client_id}` collection at render time.       │
│            These values can drift from the client's historical    │
│            state — intentional "current profile" rendering.       │
└──────────────────────────────────────────────────────────────────┘
                                │ when missing,
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  TIER 3 — Organization Defaults (businessProfile.*)              │
│            Looked up against `businesses/{business_id}` at render │
│            time. Same drift behaviour as Tier 2.                  │
└──────────────────────────────────────────────────────────────────┘
```

### Canonical `business` projection pattern

```ts
// ✅ CORRECT — every field is read live from businessProfile, no form-level
// overrides, decimal VAT contract preserved (L9).
const business: PrintableBusiness = {
  id: String(businessProfile?.id || "MOCK_BIZ_ID"),
  name: String(businessProfile?.name || "Your Company Name"),
  business_address: String(businessProfile?.business_address || ""),
  business_phone: String(businessProfile?.business_phone || ""),
  business_email: String(businessProfile?.business_email || ""),
  business_website: String(businessProfile?.business_website || ""),
  logo_url:
    typeof businessProfile?.logo_url === "string"
      ? businessProfile.logo_url
      : "",
  accent_color:
    typeof businessProfile?.accent_color === "string"
      ? businessProfile.accent_color
      : "#6aaa4f",
  secondary_accent_color:
    typeof businessProfile?.secondary_accent_color === "string"
      ? businessProfile.secondary_accent_color
      : "#804197",
  company_registration_number: String(
    businessProfile?.company_registration_number || ""
  ),
  vat_number: String(businessProfile?.vat_number || ""),
  vat_percentage:
    typeof businessProfile?.vat_percentage === "number"
      ? businessProfile.vat_percentage
      : 0.15, // ← DECIMAL, not ×100
  business_contact_person: String(
    businessProfile?.business_contact_person || ""
  ),
  bank_name: String(businessProfile?.bank_name || ""),
  bank_account_number: String(businessProfile?.bank_account_number || ""),
  bank_account_holder: String(businessProfile?.bank_account_holder || ""),
  bank_holder_id_number: String(businessProfile?.bank_holder_id_number || ""),
  bank_branch_code: String(businessProfile?.bank_branch_code || ""),
  swift_routing: String(businessProfile?.swift_routing || ""),
  charge_vat: Boolean(businessProfile?.charge_vat),
  pay_off_line: String(businessProfile?.pay_off_line || ""),
  // 🏛️ L18.T — boilerplate fields for non-financial doc types
  content_payment_terms: "",
  content_validity: "",
  content_disclaimers: "",
  content_scope_of_work: "",
  default_currency:
    (businessProfile?.default_currency as PrintableBusiness["default_currency"]) ||
    "ZAR",
};
```

### Payments collection — reconciliation contract

The `payments` collection is an **immutable event ledger** keyed by `invoice_id`:

```ts
// Canonical pattern — fired only on the Paid transition
const paymentRef = doc(collection(db, "payments"));
transaction.set(paymentRef, {
  id: paymentRef.id,
  business_id: currentInvoice.business_id,
  client_id: currentInvoice.client_id,
  invoice_id: invoiceId,
  invoice_number: currentInvoice.invoice_number,
  amount_paid: currentInvoice.grand_total,
  payment_date: serverTimestamp(),
  createdAt: serverTimestamp(),
});
```

- **Partial payment**: The original invoice is updated to `status: "Paid"` with `line_items` narrowed to the paid subset. A **new invoice** is spawned with `-P#` suffix carrying the remainder. **No `payments` doc is created for partial payments** — the partial is implicit in the line-items split.
- **Full payment**: A single `payments/{paymentId}` doc is created in the same transaction. The invoice `status` flips to `"Paid"`.
- **Historical reconciliation**: To compute "outstanding balance", sum `invoice.grand_total` minus the sum of `payments` where `invoice_id = invoice.id` AND `amount_paid > 0`. Partial-payment invoices have a negative `remaining` and a sibling `-P#` invoice carrying the remainder.

### Defensive VAT math — the canonical renderer

```tsx
// ✅ CORRECT — L9: decimal × 100 → percentage integer
VAT ({Math.round(Number(b.vat_percentage ?? 0) * 100)}%):

// ❌ WRONG — used in DocumentStagingPreview.component.tsx:124
// vat_percentage: (formData.vat_rate ?? 0.15) * 100,  // ships 15, layout × 100 = 1500
```

## Files Affected

### Compiler surface (decimal contract — KEEP)

- [`src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts`](src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts:1) — canonical invoice projection.
- [`src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts`](src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts:1) — canonical quotation projection.
- [`src/components/documents/credit-notes/wizard/steps/00-CreditNoteDataCompiler.ts`](src/components/documents/credit-notes/wizard/steps/00-CreditNoteDataCompiler.ts:1) — canonical credit-note projection.
- [`src/components/documents/statements/wizard/steps/00-statement-data-compiler.ts`](src/components/documents/statements/wizard/steps/00-statement-data-compiler.ts:1) — canonical statement projection (also defines `StatementSnapshot` immutability model).
- [`src/components/documents/delivery-notes/wizard/steps/00-DeliveryNoteDataCompiler.ts`](src/components/documents/delivery-notes/wizard/steps/00-DeliveryNoteDataCompiler.ts:1) — canonical delivery-note projection (L18.T boilerplate convention).

### Staging-preview surface (regression — FIX)

- [`src/components/unified-wizard/shared/steps/document/DocumentStagingPreview.component.tsx`](src/components/unified-wizard/shared/steps/document/DocumentStagingPreview.component.tsx:124) — VAT ×100 bug, missing logo/banking/client-contact fields.

### Payment event ledger

- [`src/lib/services/invoice-service.ts`](src/lib/services/invoice-service.ts:140) — `payments` doc creation on Paid transition.
- [`src/lib/services/invoice-service.ts`](src/lib/services/invoice-service.ts:295) — `processPartialPaymentService` for `-P#` partial invoice spawning.

### Layouts (display boundary — KEEP)

- [`src/app/documents/layouts/pdf/ClassicLayout.pdf.tsx`](src/app/documents/layouts/pdf/ClassicLayout.pdf.tsx:319) — VAT decimal ×100 conversion at render time.
- [`src/app/documents/layouts/pdf/ModernLayout.pdf.tsx`](src/app/documents/layouts/pdf/ModernLayout.pdf.tsx:315) — VAT decimal ×100 conversion at render time.

## Diagnostic Pattern

```bash
# How to recognize the VAT bug in a new wizard compiler:
grep -n "vat_percentage" src/components/documents/*/wizard/steps/*.ts* \
  src/components/unified-wizard/shared/steps/*/*.tsx

# Every hit MUST be either:
#   1. formData.vat_rate ?? 0.15                  (decimal contract — CORRECT)
#   2. businessProfile.vat_percentage            (decimal contract — CORRECT)
#   3. (formData.vat_rate ?? 0.15) * 100         (percent contract — WRONG, will be doubled by layout)
```

## Related Lessons

- **C9** — `PrintableBusiness.vat_percentage` is decimal; renderer MUST multiply by 100.
- **C18.T** — `PrintableBusiness` boilerplate fields (`content_payment_terms`, etc.) MUST be empty strings for non-financial doc types.
- **C7** — Wizard compiler is canonical RHF → PDF mapper; view pages reverse-synthesise the compiler's input shape from stored records.
