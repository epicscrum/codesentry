## C93 — [Audit & Control] Perform IoC and Layout Duplication Audits Before Editing Component Interfaces

### Date

2026-09-04

### Incident

- Inline edits applied to `Quotation.wizard.tsx` failed to reflect on screen at `/quotations/create`.
- The active route was consuming `quotation-wizard.component.tsx`, which passed its own `customHeader` render-prop and overrode child adapter definitions.
- Files affected:
  - `src/components/documents/quotations/wizard/Quotation.wizard.tsx`
  - `src/components/documents/quotations/wizard/quotation-wizard.component.tsx`
  - `src/components/documents/quotations/wizard/steps/3-preview/03-QuotationStepPreview.component.tsx`

### Root Cause

Breach of the Single Source of Truth Principle. Component headers were defined twice across parallel wrapper layers (`Quotation.wizard.tsx` adapter vs. `quotation-wizard.component.tsx` route container) with an unmonitored hardcoded fallback block inside `03-QuotationStepPreview.component.tsx`.

### The Law

Before modifying layout signatures or callback interfaces, Code AI MUST trace the active route entry point in `src/app/`, audit for callback props that create duplicate layouts, functions, or structures across parent containers and child step fallbacks, and target the true top-most mounting component.

### The Fix

Audit the route entrypoint in `src/app/` to identify the active outer wrapper. Strip duplicate callback overrides from intermediate adapters, suppress unused interface parameters using void expressions to satisfy TypeScript contracts without triggering ESLint no-unused-vars rules, and consolidate header logic into the primary mounted container or a single shared component.

### Resolved By

- EPIC-WIZARD-001 (2026-09-04): Delivered `src/components/documents/wizard/shared/UniversalDocumentHeader.component.tsx` (Single Source of Truth for `mode: 'CREATION' | 'VIEW'`). All five wizard + four view routes re-wired through the shared component. The duplicate `Quotation.wizard.tsx` and `Invoice.wizard.tsx` adapters were collapsed into `*.component.tsx`. The hardcoded fallback block inside `03-QuotationStepPreview.component.tsx` had already been remediated in a prior patch — no rebuild required there. The orphaned `use-quotation-wizard-lifecycle.tsx` hook (which defined a third `wizardActionHeader` site) was deleted per Lesson C93's "Single Source of Truth" obligation.

### Files Affected (Legacy)

- `src/components/documents/quotations/wizard/quotation-wizard.component.tsx` (CREATION site, refactored)
- `src/components/documents/invoices/wizard/invoice-wizard.component.tsx` (CREATION site, refactored)
- `src/components/documents/quotations/wizard/steps/3-preview/03-QuotationStepPreview.component.tsx` (prop type widened: render-prop → `ReactNode`)
- `src/components/documents/invoices/wizard/steps/3-preview/03-InvoiceStepPreview.component.tsx` (prop type widened: render-prop → `ReactNode`)
- `src/components/documents/credit-notes/wizard/steps/3-preview/03-CreditNoteStepPreview.component.tsx` (prop type widened)
- `src/app/quotations/view/[id]/page.tsx` (VIEW site)
- `src/app/invoices/view/[id]/page.tsx` (VIEW site)
- `src/app/credit-notes/view/[id]/page.tsx` (VIEW site)
- `src/app/delivery-notes/view/[id]/page.tsx` (VIEW site — single-row layout normalised to 2-row matrix)

### Files Removed

- `src/components/documents/quotations/wizard/Quotation.wizard.tsx` (collapsed into `quotation-wizard.component.tsx`)
- `src/components/documents/invoices/wizard/Invoice.wizard.tsx` (collapsed into `invoice-wizard.component.tsx`)
- `src/hooks/quotation/use-quotation-wizard-lifecycle.tsx` (orphan confirmed by `git --no-pager grep` — zero importers)
