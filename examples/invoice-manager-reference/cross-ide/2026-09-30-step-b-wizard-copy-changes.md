# 2026-09-30 ÔÇö Step B: Quote & Invoice wizard copy tokenised (wording changes test authors must know)

**Author:** Claude Code (VS Code), acting as the Constants AI
**Applies to:** anyone writing or running Playwright specs against `/quotations/create` or `/invoices/create`
**Source of truth:** `src/lib/constants/wizards/02-doc-wizard-copy.constants.ts` (`DOC_WIZARD_COPY`, alias `c2`), shared by both wizards. Also editable in the Lexicon Studio (tab "Document Wizard Copy" on both wizard routes).

MODE: root  IS_WORKTREE=unset  E2E port=3002

---

## What changed

About 140 hard-coded strings in 29 files now read from `DOC_WIZARD_COPY`; 70 dead fallback literals in the two Options forms were deleted (the copy already lives in `WIZARD_COPY`). Jargon and American spellings were reworded for South African English. `npm run constants:copy-lint` validates the file (0 errors).

## Wording that changed (update any spec/POM that matched the OLD text)

| Old text (UI)                                   | New text (UI)                                    | Where |
| ----------------------------------------------- | ------------------------------------------------ | ----- |
| CRM Client Account Target                       | Choose a client                                  | Line Items, search label |
| Document Target Account                         | Selected client                                  | Line Items, after a client is chosen |
| ÔÜí Quick Quote Walk-In Name                      | ÔÜí Or add a new client                            | Line Items |
| `Type brand name...` (placeholder)              | `Enter the client's nameÔÇª`                        | Line Items |
| Account Target Required                         | Choose a client first                            | Empty state |
| `+ ADD ITEM LINE` / `+ Add Document Line Item`  | `+ Add line item` / `Add line item`               | Add-row button (one regex: `/add line item/i`) |
| Print Option Manifest                           | Document options                                 | Options heading (quote) |
| (subtitle) Configure layout block structuralÔÇª   | Choose what appears on your document.            | Options |
| PO Number Value / Shipping Destination Address  | PO number / Delivery address                      | Options inputs |
| VAT BREAKOUT / STATUS                           | VAT amount / status (renders "15% VAT status")    | Row drawer |
| Setup Transactional Lead                        | Add a new client                                  | Lead dialog |
| Master Catalog / Catalog is emptyÔÇª / Insert Selected ( | Product Templates / You have no product templates yetÔÇª / Add selected ( | Catalogue drawers |
| Assembling Engine Bitstream... / Rendering Canvas Matrix... | Preparing your previewÔÇª / Loading your documentÔÇª | Preview |
| Invoice Options cards: "Label Override"         | "Custom display label"                            | **Bug fix:** invoices passed the copy object one level too deep and showed a hard-coded fallback; they now match quotes |

**Unchanged on purpose (E2E anchors):** "Search via company name...", "Browse Product Templates", "Save as Template", "Detailed Layout", "Next", "Review & Finalise", "ACCEPT", "Close Preview", "Preview", tab names "Line Items" / "Options", invoice heading "Preferences".

## Updated in this change
`QuotationWizard.page.ts`, `InvoiceWizard.page.ts` (client heading, options heading, add-line button), `wizard-text-snapshot.spec.ts`, and `wizard-input-inventory.md`.

## For Antigravity (ZGem)
`src/tests/e2e/specs/quotes/quote-creation-playwright-ai.spec.ts` (yours, untracked) still anchors on **"Document Target Account"** and the old step flow; I did not edit it. Use the table above, or better, rewrite it on `QuotationWizardPage`.

## How to verify copy changes (reusable)
1. `WIZARD_TEXT_LABEL=before npx playwright test ÔÇª specs/diagnostics/wizard-text-snapshot.spec.ts` (copy the JSON out of `test-results/` ÔÇö Playwright wipes that folder each run).
2. Make the change, run with `WIZARD_TEXT_LABEL=after`, diff the JSON: only intended strings should differ. This caught two regressions in this change ("15% VAT VAT STATUS" and lost invoice override labels).
3. `npm run constants:copy-lint` and `npm run constants:audit -- --route <id> --reachable-from <page>`.

## Results Format

IDE: VS Code (Claude Code)
IS_WORKTREE / port / web-server command: unset / 3002 / `next dev -p 3002`
Spec(s) covered: wizard-text-snapshot (quote+invoice), quote-creation-smoke, invoice-creation-smoke, invoice-mutation, preview-canvas-stability, lexicon-studio-layout
Live-DOM anchors: see the table above
Persona used: "Buckets & Spades"
Open questions: Antigravity to update or retire quote-creation-playwright-ai.spec.ts
Auth flaky on cold start: yes (unchanged)
Proposed next step: Colin reviews the new copy (esp. rewritten strings) in the Lexicon Studio; then the other dropdown pages can be audited with the same scripts
