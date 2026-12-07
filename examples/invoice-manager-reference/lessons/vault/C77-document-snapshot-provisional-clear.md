## C77 — EPIC RE-ALIGNMENT: Document Snapshot Client-Field Sync & Provisional Clear

### Date

2026-09-01

### Incident

- EPIC RE-ALIGNMENT (Sprint 2026-09) required standardizing document snapshot save payloads across invoice + quotation wizard step controllers so the 4 canonical client fields (`client_id`, `client_name`, `crm_complete`, `client_status`) write cleanly without `provisional_client_name` collision.
- Pre-existing payload at [`01-InvoiceStepItems.component.tsx`](src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx) and [`01-QuoteStepItems.component.tsx`](src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx) already set the 4 fields synchronously (✅) but did NOT clear `provisional_client_name` after binding `client_id` (❌).
- The downstream compiler's 3-tier resolver (`formData.client_name || matchedClient?.client_name || formData.provisional_client_name`) makes `provisional_client_name` the LAST-RESORT FALLBACK. Leaving it set creates a state where both `client_name` and `provisional_client_name` carry values — a subsequent edit that nulls `client_id` (e.g., user clears the client picker) would silently fall back to the stale `provisional_client_name`, leaking draft data into the rendered PDF.

### Root Cause

The `commitProvisionalLeadData` handler was authored assuming the 4 canonical fields would be sufficient post-commit. It missed the canonical "draft-only capture MUST NOT co-exist with hydrated client record on the same form snapshot" invariant from the Lessons learned log.

### The Law

When a step component commits a lead and binds a real `client_id`, it MUST clear ALL draft-only client capture fields (`provisional_client_name`) in the same synchronous setValue batch. The compiler's last-resort fallback resolver design assumes only ONE of `client_name` / `matchedClient?.client_name` / `provisional_client_name` is populated at any time.

### The Fix

1. **Added** `setValue("provisional_client_name", "", { shouldDirty: true })` immediately after the `client_status` setValue in BOTH [`01-InvoiceStepItems.component.tsx`](src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx) and [`01-QuoteStepItems.component.tsx`](src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx).
2. **Verified** the 4 canonical fields already write synchronously via existing `setValue` calls (`client_id`, `client_name`, `crm_complete`, `client_status`).
3. **Audited** downstream compiler persistence:
   - [`00-InvoiceDataCompiler.ts:275`](src/components/documents/invoices/wizard/steps/00-InvoiceDataCompiler.ts:275) persists `client_id: client.id`
   - [`00-QuotationDataCompiler.ts:268`](src/components/documents/quotations/wizard/steps/00-QuotationDataCompiler.ts:268) persists `client_id: client.id`
   - Both compilers serialize `client_name` (3-tier resolver), `crm_complete`, `client_status`
4. **Confirmed** save services (`invoice-service.ts`, `quotation-service.ts`) persist the 4 fields via the compiled `client` sub-document.

### Files Affected

- `src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx` — added `provisional_client_name` clear (was 593 → 558 lines)
- `src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx` — added `provisional_client_name` clear (was 598 → 565 lines)
- `.cline/lessons/00-master-index.md` — added C77 row to the Code domain
- `examples/invoice-manager-reference/lessons/vault/C77-document-snapshot-provisional-clear.md` — this file

### Follow-Up Backlog Item

Both step components remain over the 350-line gravity ceiling (558 + 565 lines) — pre-existing condition, not introduced by Task 4. Future EPIC should extract `commitProvisionalLeadData` (~110 lines) into a `*.hooks.ts` sibling per C74 Law 4.
