# 2026-10-14: TAX INVOICE on Classic and Modern layouts (EPIC-VARIOUS-002 Task 14)

## 1. What was added

`src/tests/e2e/specs/org-settings/tax-invoice-layouts.spec.ts` (serial, `@mutation`). With VAT registration ON it creates **one client (with a VAT number) and one invoice**, then opens that invoice under each layout and reads the real PDF ("Create PDF"). For Classic and Modern it asserts: `TAX INVOICE`, the supplier VAT number, the recipient VAT number (`VAT: <number>`), the `VAT (15%)` line, the VAT amount and the total.

New POM methods on `OrganisationWizardPage`: `readDocumentStyle()` and `setDocumentStyle("Classic" | "Modern")` (Visuals step, "Document Layout Style" picker). The VAT state and layout are recorded first and restored in `afterAll`.

The VAT-OFF case (plain `INVOICE`) stays in `vat-registration-drives-documents.spec.ts`.

## 2. Why it lives in `org-settings/`

`playwright.config.cjs` matches everything under `specs/invoices/**` in three extra projects (`invoices-desktop`, `-tablet`, `-mobile`). A spec there would run 4 times, creating 4 clients and 4 invoices and mutating the shared org each time.

## 3. Failure found while writing it

First version of `layoutSelected()` filtered a plain wrapper `div`, which holds both cards, so `readDocumentStyle()` always answered "Modern". Both tests passed, but the Modern PDF was really Classic (identical text and byte size). Fixed by scoping to the deepest `div.cursor-pointer` holding the card title and matching its exact "Selected" badge. **Lesson: a layout test must prove the two outputs differ.** After the fix the PDFs differ (77,517 vs 77,149 bytes).

The two layouts print the same text (same fields), so text alone cannot tell them apart; the check was by file size and a clean read of the picker.

## 4. Run history

| Run | Result |
| :-- | :-- |
| 1 | 3 passed (3.1 min), but Modern did not switch (selector bug above) |
| 2 | 3 passed (2.9 min), PDFs differ |

## 5. Observations

- `ensureAuthenticated` re-primes a "stale" session before most tests (existing behaviour, see the 2026-10-13 entry).
- Each run leaves one client named `TaxInv Layout <id>` and one invoice in the sandbox (the end-of-task prune handles them).

## Results Format

IDE: VS Code (Claude Code)
IS_WORKTREE / port / web-server command: unset / 3002 / npm run dev:e2e (started by Playwright)
Spec(s) covered: src/tests/e2e/specs/org-settings/tax-invoice-layouts.spec.ts
Live-DOM anchors: Visuals tab; `div.cursor-pointer` card holding "Classic Layout" / "Modern Layout" with a "Selected" badge; `input[name="vat_number"]`; `input[name="client_vat_number"]`; "Create PDF" button
Persona used: a fresh client created per run (`TaxInv Layout <id>`); business is the sandbox org
Open questions: the layouts print identical text, so the test cannot assert layout-specific content; consider a visual or structural check later
Auth flaky on cold start: no
Proposed next step: Colin to review; include in the full E2E run, then prune the sandbox
