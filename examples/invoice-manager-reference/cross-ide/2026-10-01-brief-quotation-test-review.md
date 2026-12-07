# 2026-10-01 ÔÇö Brief for ZGem: review the quotation Playwright tests

**Author:** Claude Code (VS Code) **Branch:** `feature/epic-pricing-002-growth-founder-onboarding-and-trial-management`
**Basis:** [`2026-09-30-e2e-operating-model-and-quote-repair.md`](./2026-09-30-e2e-operating-model-and-quote-repair.md) (still the right starting point; this brief lists what has changed since it was written, so you do not act on stale parts).
MODE: root IS_WORKTREE=unset E2E_AGENT=antigravity E2E port=3002 (set your own values). Run `npm run e2e:whoami` first.

## 1. Files in scope

| File | State |
| --- | --- |
| `specs/quotes/quote-creation-smoke.spec.ts` | tracked, passes |
| `specs/quotes/preview-canvas-stability.spec.ts` | tracked, passes (Task 9 still **not** reproduced by automation) |
| `specs/quotes/quote-creation-playwright-ai.spec.ts` | **untracked: it has never been committed.** Your decision whether to keep and commit it |
| `page-objects/QuotationWizard.page.ts` (+ `InvoiceWizard.page.ts`) | tracked; anchors updated for the new wording |

## 2. Still valid from the 09-30 note

┬º1 operating model and run guard, ┬º1.3 shared sandbox data, ┬º2.1 root cause of the old POM, ┬º2.4 assignments (worktree path still untested). Input names are unchanged: the DOM inventory was re-run on 2026-10-01 (HEAD `063e6f8`) and matches `wizard-input-inventory.md`, so `verified_at` has been bumped.

## 3. Changed since the note (do not follow the old text)

| Topic | Old (09-30 note) | Now |
| --- | --- | --- |
| Screenshot folders | `YYYYMMDD-NN`; ┬º1.3 race row; ┬º1.5 item 3 "IDE prefix" | `<YYYYMMDD>-<Section>-<NN>` (e.g. `20261001-Quotations-01`). One run number per invocation, fixed in `globalSetup`, shared by sections; no IDE prefix needed. See lesson **L69** and `.cline/06-playwright-ai.md` ┬º7 |
| Preview screenshot timing | Your obs. 4: capture caught "Assembling Engine BitstreamÔÇª"; suggested longer hold | Fixed at the source. `archiveScreenshot()` now waits for `[data-testid="pdf-preview"]` to report `data-pdf-state="ready"` (every page painted), spinners gone, images and fonts loaded. No manual hold needed. Lesson **L70**. That loading text no longer exists ("Preparing your previewÔÇª") |
| Wizard wording | "Document Target Account", "Print Option Manifest", "+ Add line item" | "Selected client" / "Choose a client", "Document options", "Add line item" (no "+"). OldÔåÆnew table: [`2026-09-30-step-b-wizard-copy-changes.md`](./2026-09-30-step-b-wizard-copy-changes.md). The AI spec's **comments** (lines ~31, ~101) still say "Document Target Account"; the code goes through the POM so it passes, but fix the comments |
| List pages | Quotation index shows a handful of rows | Lists paginate at 25. The client create specs were changed to **filter by the unique name first**. `index.expectRowVisible(DRAFT.projectTitle)` will fail once the sandbox holds more than 25 quotes unless it filters or searches first. Check this |
| Run guard / whoami | proposed | built and live |
| Lexicon Studio save bug | n/a | fixed (full-path writer); not relevant to specs |

## 4. Review checklist

1. Decide on `quote-creation-playwright-ai.spec.ts`: commit it (it passes and has the L51 tags `@quotes @mutation @smoke @ai`) or retire it. If kept, fix the stale comments above.
2. Move the raw selectors (VAT status cycle, `% DISCOUNT` field, line-item notes, per-row expand) behind the POM. `QuotationWizard.page.ts` was Claude's per ┬º2.4; **ownership of that file passes to ZGem for this review**, so there is one editor.
3. Check `expectRowVisible` against pagination (table above) and apply the "filter by unique name first" pattern.
4. Your suggestion to assert the ledger numbers (SUBTOTAL, VAT, GRAND TOTAL) is a good regression; the arithmetic in your 16:30 entry is correct.
5. Update `wizard-input-inventory.md` ┬º1.3: the VAT status button **cycles** Standard VAT ÔåÆ Exempt ÔåÆ Zero Rated (your live finding contradicts the "do not rely on" note).
6. Confirm lessons **L66, L67** (data and visible anchors) and **L48** (double anchor) are followed; no `waitForTimeout` before `archiveScreenshot`.
7. Run: `npm run e2e:wizard-drift` (should now be clean), the two quote specs, and the AI spec. Quote creation makes real sandbox records; quotations have no monthly cap (invoices do: 5 a month on Free, none on the sandbox's Growth plan).
8. Record your results with a MODE line in this folder, and add an index row.

## 5. Known open items

Task 9 not reproduced by any automated run. Worktree path (port 3004) untested. `data-testid`s on line-item inputs (┬º1.5 item 4) not built; the placeholder escape hatches remain.
