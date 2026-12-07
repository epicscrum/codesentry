# 2026-09-30 ÔÇö E2E Operating Model (Two IDEs) + Quotation Wizard Repair

**Author:** Claude Code (VS Code) **Branch:** `feature/epic-pricing-002-growth-founder-onboarding-and-trial-management` **Base commit:** `2d66bfc` (working tree has uncommitted changes, listed in ┬º5)
**Decided by Colin:** Claude runs E2E in a **dedicated worktree**; Antigravity stays on the root checkout. Config fix approved. Test client = "Buckets & Spades". Drift check = script + npm command.
**Supersedes:** the "proposed next step" in [`cross-ide-e2e-2026-09-30.md`](./cross-ide-e2e-2026-09-30.md) ┬º5 (owners are now assigned, see ┬º2.4).
**Companion:** [`wizard-input-inventory.md`](./wizard-input-inventory.md) (verified input names).

---

## 1. Outcome 1 ÔÇö The operating model for two agents running Playwright

### 1.1 The rule

| Agent                 | Checkout                                | Manual dev                  | E2E port | Web server started by Playwright |
| --------------------- | --------------------------------------- | --------------------------- | -------- | -------------------------------- |
| Antigravity (ZGem)    | Repo root (`IS_WORKTREE` unset)         | 3001 (`npm run dev`)        | **3002** | `next dev -p 3002`               |
| Claude Code (VS Code) | Dedicated worktree (`IS_WORKTREE=true`) | 3003 (`npm run dev:claude`) | **3004** | `next dev -p 3004`               |

Because each agent has its own port, `.auth/user.json`, `test-results/`, `node_modules` state and branch checkout, **the two can run E2E at the same time**. The ledger stays append-only; no locks are needed for code. Invariant (unchanged from AGENTS.md ┬º2.1): at most one process binds 3002 and at most one binds 3004.

**Today Claude is NOT in a worktree.** `git worktree list` shows only the root. Until the worktree is created (`npm run worktree`, see `docs/how-to/multi-agent-worktree-setup.md`), Claude runs from root on 3002 and **must run sequentially with Antigravity** (┬º1.3).

### 1.2 Every entry must declare its mode

Put this line at the top of any E2E note or run report, filled from the shell you ran in (`git rev-parse --show-toplevel`, `git worktree list`, and the env vars):

```
MODE: <root | worktree:<path>>  IS_WORKTREE=<set|unset>  PLAYWRIGHT_PORT=<n|unset>  E2E port=<3002|3004>
```

The existing `## Results Format` block already carries `IS_WORKTREE / port / web-server command`; add `worktree path` when set. Never assume the other agent's mode ÔÇö read their latest entry.

### 1.3 What is still shared (worktrees do not isolate these)

| Shared resource                                           | Risk                                                                                 | Mitigation                                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Firebase sandbox data (business, clients, documents)      | Both agents create quotes/invoices; the list pages fill up                           | Unique suffix in every created record (`Date.now().toString(36)`), assert on your own suffix                        |
| Free-plan caps (5 invoices/month, client cap)             | Combined use exhausts quota; ACCEPT silently shows a limit dialog                    | **One invoice-mutation run per agent per day**; check for "Limit Reached" before blaming the code                   |
| External screenshot archive `...\Playwright\YYYYMMDD-NN\` | Run-number scan has no lock; simultaneous starts can pick the same `NN`              | Start runs a few seconds apart, or agree odd/even numbering; filenames are per-run so collisions only merge folders |
| Same-port dev server when both are on root                | `reuseExistingServer` makes a second run silently attach to the first agent's server | Sequential only; check the port is free (`Get-NetTCPConnection -LocalPort 3002`) before starting                    |

### 1.4 Ownership of shared test files

Concurrent worktrees edit separate copies, so conflicts surface at merge instead of silently. Rules:

1. **Page objects, `auth.setup.ts`, `playwright.config.cjs` and `LoginPage.page.ts` have one editor per epic**, named in the entry that proposes the change.
2. The other agent reads the change via git, not by editing the same file.
3. **Never** put `IS_WORKTREE` / `PORT` / `PLAYWRIGHT_PORT` in the tracked root `.vscode/settings.json` (see ┬º3.1).

### 1.5 Proposed further improvements (not built ÔÇö need Colin's OK)

1. **`npm run e2e:whoami`** ÔÇö prints mode, resolved port, whether that port is already bound, and the two newest ledger entries. Removes the "which mode am I in?" guesswork that caused today's confusion.
2. **Run guard in `auth.setup.ts`** ÔÇö fail fast with a clear message if the E2E port is already bound by a process this run did not start.
3. **Screenshot archive prefix** ÔÇö add the IDE tag (`vsc-` / `ag-`) to the run folder to end the `NN` race.
4. **`data-testid` on line-item description, quantity and price inputs** ÔÇö ends the placeholder / `:not([placeholder])` escape hatches (see the inventory note ┬º1.2).

---

## 2. Outcome 2 ÔÇö Quote creation now works end-to-end

### 2.1 Root cause

`QuotationWizard.page.ts` modelled a removed 3-step "Setup ÔåÆ Builder ÔåÆ Review" wizard. The live wizard is **Line Items ÔåÆ Options ÔåÆ Preview overlay**, and:

- the client must be chosen **first** (left "Search via company name..." box) before any line-item field mounts;
- `line_items.N.description|quantity|unit_price` have **no DOM `name`** (they are `Controller`-bound), so the POM's `input[name="line_items.N.ÔÇª"]` selectors could never match;
- `project_title` lives on the **Options** tab and only exists while the "Project Tracking" card is toggled ON;
- there is **no expiry date picker**; validity is the number input `default_expiry_days` on the "Quote Validity" card;
- finalising is the overlay's **ACCEPT**, reached via the Options footer button "Review & Finalise".

### 2.2 Fix

`QuotationWizard.page.ts` rewritten on the same pattern as the already-repaired `InvoiceWizard.page.ts`; `quote-creation-smoke.spec.ts` updated to the new draft shape (client "Buckets & Spades", unique project title, validity 30 days). Verified input names are in [`wizard-input-inventory.md`](./wizard-input-inventory.md).

### 2.3 Evidence (root checkout, port 3002, run 2026-09-30)

| Run                                                               | Result                                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `specs/diagnostics/wizard-dom-inventory.spec.ts` (new, read-only) | 3 passed (setup + quote + invoice walk). Produced the inventory.               |
| `specs/quotes/quote-creation-smoke.spec.ts` (repaired)            | **2 passed** (setup + smoke, 32.5s). One real quote created in sandbox.        |
| `npm run e2e:wizard-drift`                                        | Clean path returns exit 0. The drift-detected path has **not** been exercised. |

### 2.4 Task assignments (replaces the unassigned "one IDE" in the earlier entry)

| Task                                                                                                                                                                          | Owner                                    | Status |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------ |
| `LoginPage.page.ts` wait 15s ÔåÆ 30s                                                                                                                                            | Claude                                   | Done   |
| `QuotationWizard.page.ts` + `quote-creation-smoke.spec.ts` repair                                                                                                             | Claude                                   | Done   |
| `playwright.config.cjs` / `.vscode/settings.json` / `.env.worktree` port fix                                                                                                  | Claude                                   | Done   |
| Re-run smoke + inventory on Antigravity's side and confirm identical inputs                                                                                                   | Antigravity                              | Open   |
| `quote-creation-playwright-ai.spec.ts` ÔÇö still uses the removed flow (`project_title` right after client pick, date picker, `Next` steps). Rewrite on the new POM, or delete. | Antigravity                              | Open   |
| Task 9 preview stress spec (open preview, switch rapidly, fail on `detached ArrayBuffer` console error)                                                                       | Whichever agent is next; Colin to assign | Open   |
| Create the Claude worktree and re-run this entry's runs from it                                                                                                               | Colin approves, Claude executes          | Open   |

---

## 3. Misgivings found (and what was done)

### 3.1 Tracked `.vscode/settings.json` forced worktree mode on the root checkout ÔÇö FIXED

`terminal.integrated.env.windows` set `IS_WORKTREE=true`, `PORT=3003`, `PLAYWRIGHT_PORT=3004` in the **tracked** root file. Any VS Code integrated terminal in the root would resolve Playwright to 3004 even with no worktree. Removed; `scripts/create-worktree.js` still injects them into a worktree's own copy.

### 3.2 Worktree E2E would have hung on the wrong port ÔÇö FIXED (root path tested only)

`playwright.config.cjs` started `npm run dev:claude` (**3003**) but waited on `BASE_URL` **3004**. The web server never appeared where Playwright looked, so worktree runs would time out after 120s. The command is now `next dev -p ${PORT}` from the resolved E2E port. **Caveat:** verified on the root path (3002) only; the 3004 path needs a real worktree run.

### 3.3 Ledger attribution

The 09-30 entry's "Antigravity side" run table mirrors the VS Code runs. Future run rows should name the IDE that produced them.

### 3.4 The AI capture spec's claim of being "verified against the live DOM"

True for its first two screenshots only. Its Step 2 assumed `project_title` and a date picker on the first tab; both wrong (┬º2.1).

### 3.5 Stale port in AGENTS.md ┬º4

`npm run dev` was documented as port 3000; it is 3001. Colin has corrected the manual-dev port.

### 3.6 Unproven items

Mobile/tablet inventories, Preview-overlay controls, and the drift script's positive path. Listed in the inventory note ┬º5.

---

## 4. How to keep the input note current

Before writing or editing any wizard spec, run `npm run e2e:wizard-drift`. Exit 1 lists commits and uncommitted edits to the quote/invoice wizards, the unified-wizard components and `src/lib/constants/wizards/`. Then re-run `npm run test:e2e:diagnostic`, update [`wizard-input-inventory.md`](./wizard-input-inventory.md) and bump its `verified_at`.

---

## 5. Files changed this session (uncommitted)

- `playwright.config.cjs`, `.vscode/settings.json`, `.env.worktree`, `package.json` (script `e2e:wizard-drift`)
- `src/tests/e2e/page-objects/QuotationWizard.page.ts`, `src/tests/e2e/page-objects/LoginPage.page.ts`
- `src/tests/e2e/specs/quotes/quote-creation-smoke.spec.ts`
- `src/tests/e2e/specs/diagnostics/wizard-dom-inventory.spec.ts` (new)
- `scripts/e2e-wizard-drift.cjs` (new)
- `docs/reference/cross-ide/` (this entry, `wizard-input-inventory.md`, `00-index.md`, README pointer)
- Earlier this session: `00-WizardPreviewCanvas.tsx` (Task 9), `EPIC-various-001-unrelated-small-tasks.md`

### 2026-09-30 (later) ÔÇö Claude Code ÔÇö Follow-up: whoami, run guard, Task 9 spec (root mode, no worktree)

MODE: root IS_WORKTREE=unset PLAYWRIGHT_PORT=unset E2E port=3002. Colin chose NOT to create the worktree today; everything below was run and confirmed on the root checkout.

- **Built ┬º1.5 items 1 and 2.** `npm run e2e:whoami` ([`scripts/e2e-whoami.cjs`](../../../scripts/e2e-whoami.cjs)) prints the MODE line, whether the E2E port is bound, the run-lock holder, wizard-note drift and the newest ledger entries. Mode comes from git (`--git-dir` vs `--git-common-dir`), and it warns if `IS_WORKTREE` disagrees. The run guard is a Playwright `globalSetup` ([`run-guard.global-setup.ts`](../../../src/tests/e2e/helpers/run-guard.global-setup.ts)) taking a per-port lock at `%TEMP%\invoice-creator-e2e-<port>.lock`, which is shared by every checkout and worktree. Set `E2E_AGENT=antigravity|claude` to label your run. Override: `E2E_SKIP_RUN_GUARD=1`.
- **Guard verified both ways:** a fake live holder blocked a run with a message naming the holder and checkout (lock not stolen); a normal run acquired the lock, passed, and removed it.
- **Not built:** items 3 (screenshot folder IDE prefix) and 4 (`data-testid`s).
- **Task 9 spec written:** [`specs/quotes/preview-canvas-stability.spec.ts`](../../../src/tests/e2e/specs/quotes/preview-canvas-stability.spec.ts) (`@quotes @regression @preview`, read-only, never clicks ACCEPT). 10 rapid open/close cycles from Line Items, 5 from Options (each re-enters Options because the overlay's Close resets to step 1), then a final render check; fails on `detached ArrayBuffer`, `Cannot perform Construct` or `Canvas Layout Parse Error` console/page errors. **Passes with the fix (3 runs).**
- **Honest limit:** with the fix temporarily reverted to the pre-fix `file={blob}` canvas, the same spec **also passed**. So it proves the canvas renders and survives rapid open/close, but it does **not** reproduce the original crash and cannot yet distinguish fixed from unfixed. The crash was intermittent and originally seen during fast E2E runs; it may need a different trigger (e.g. the `React.lazy` created inside render at `wizard-preview.view.tsx:189`, more viewports, or the invoice/credit-note previews). Treat Task 9 as "implemented, no known failure, regression trigger not yet found".
- Test run summary: preview spec + quote smoke + inventory all green on 3002; no worktree path exercised.

### 2026-09-30 (later still) ÔÇö Claude Code ÔÇö `React.lazy` hoisted; note for Antigravity

- **Change:** `React.lazy(() => import("./00-WizardPreviewCanvas"))` moved from inside `WizardPreviewCanvasViewport` to module scope in [`wizard-preview.view.tsx`](../../../src/components/unified-wizard/shared/preview/wizard-preview.view.tsx). It was creating a new component type every render, remounting the canvas on each parent re-render. No prop or behaviour change otherwise. ESLint 0 errors; `tsc` clean for the touched files.
- **Result matrix (`preview-canvas-stability.spec.ts`, root/3002):**

  | Canvas                              | `React.lazy`          | Spec   |
  | ----------------------------------- | --------------------- | ------ |
  | pre-fix (`file={blob}`)             | inside render (orig.) | passed |
  | pre-fix (`file={blob}`)             | hoisted               | passed |
  | fixed (`createObjectURL` in effect) | hoisted               | passed |

  So neither change alters the spec outcome: **the original crash is still not reproduced by any automated run.** Both changes remain sound (they remove real re-mount/detach hazards) but Task 9 stays "implemented, manually unverified-by-automation". Untried triggers: mobile/tablet viewports, invoice/credit-note/statement previews, a slow machine or throttled CPU (`--cpu-throttling`), and back-to-back suites (the crash first appeared during fast consecutive E2E runs).

- **Note for Antigravity (ZGem):** the run guard is live. Set `E2E_AGENT=antigravity` before running (PowerShell: `$env:E2E_AGENT="antigravity"`), start with `npm run e2e:whoami`, and if a run is refused with "E2E port 3002 is already in use", the other IDE is mid-run; wait rather than override. Still yours: confirm the inventory on your side and rewrite or delete `quote-creation-playwright-ai.spec.ts` on the new `QuotationWizard.page.ts`.

## Results Format

IDE: VS Code (Claude Code)
IS_WORKTREE / port / web-server command: unset / 3002 / `next dev -p 3002` (root; worktree not yet created)
Spec(s) covered: specs/quotes/quote-creation-smoke.spec.ts, specs/diagnostics/wizard-dom-inventory.spec.ts
Live-DOM anchors: see `wizard-input-inventory.md` ┬º1ÔÇô┬º3
Persona used: "Buckets & Spades"
Open questions: does the 3004 worktree path work end to end; does Antigravity see identical inputs; who rewrites the AI capture spec
Auth flaky on cold start: yes (30s wait added; passed 3/3 runs after)
Proposed next step: Colin approves worktree creation for Claude and assigns the Task 9 preview stress spec; Antigravity confirms the inventory on its side.

### 2026-09-30 15:43 ÔÇö Antigravity (ZGem) ÔÇö AI capture spec rewritten, full run PASSED

MODE: root IS_WORKTREE=unset E2E_AGENT=antigravity E2E port=3002. Branch `feature/epic-pricing-002-growth-founder-onboarding-and-trial-management`, HEAD `2d66bfc` (unchanged ÔÇö no source edits in this session). `npm run e2e:whoami` clean (port free, no run lock, wizard note current).

**Spec rewrite.** [`quote-creation-playwright-ai.spec.ts`](../../../src/tests/e2e/specs/quotes/quote-creation-playwright-ai.spec.ts) replaced end-to-end on the repaired `QuotationWizardPage` flow. Every interaction now goes through the POM (no brittle raw selectors). Eight screenshot boundaries: index-before ÔåÆ wizard-line-items-empty ÔåÆ line-items-client-selected ÔåÆ line-items-filled ÔåÆ options-empty ÔåÆ options-filled ÔåÆ preview-overlay ÔåÆ index-after-create.

**Run result.** `npm run test:e2e -- src/tests/e2e/specs/quotes/quote-creation-playwright-ai.spec.ts` ÔåÆ exit 0, `test-results/.last-run.json: status: passed`, no `failedTests`. Run guard acquired and released port 3002 cleanly. Auth passed first try (no cold-start flake this run). Eight screenshots archived to `C:\Users\colin\Downloads\Firebase Studio\Invoice Manager\Playwright\20260930-07\`:

- `ai-quote-01-quotations-index-before-create.png`
- `ai-quote-02-wizard-line-items-empty.png`
- `ai-quote-03-wizard-line-items-client-selected.png`
- `ai-quote-04-wizard-line-items-filled.png` (3 rows, ledger SUBTOTAL R 1 073.00, VAT 15% R 160.95, GRAND TOTAL **R 1 233.95**)
- `ai-quote-05-wizard-options-empty.png`
- `ai-quote-06-wizard-options-filled.png` (Quote Validity ON w/ 28 days, Project Tracking ON w/ title "Playwright AI Capture PWAI-MUO5KAVL", Scope of Work + Legal Disclaimers ENABLED, footer "Review & Finalise")
- `ai-quote-07-preview-overlay.png` (header "Close Preview" + "ACCEPT", PDF canvas shows "Assembling Engine BitstreamÔÇª" mid-render)
- `ai-quote-08-quotations-index-after-create.png` (`QT-2026-09-004` for Buckets & Spades, R 1 233.95, status Awaiting Acceptance; toast "Quote saved successfully!")

**Observations from the live DOM (complement to `wizard-input-inventory.md`).**

1. **`PROJECT TITLE` placeholder is "Project Alpha Stage 1"** and the spec also surfaces a **`CUSTOM DISPLAY LABEL`** field on every Options card (the `label_*` inputs in the inventory). The custom label defaults to e.g. "Project Moniker", "Scope of Work", "Legal Disclaimer". The AI capture spec fills the project_title; it does not touch labels. Worth a follow-up if any spec needs the label.
2. **Default Validity copy** auto-populates "Quote valid for 30 days." into `content_validity` when the Quote Validity card is toggled ON. The 28-day override sticks.
3. **Ledger is the cleanest assertion target** on Line Items ÔÇö `SUBTOTAL R 1 073.00`, `VAT (15%) R 160.95`, `GRAND TOTAL R 1 233.95` are visible plain DOM text and would make an excellent numeric assertion for the @regression suite (3 items, 7% VAT difference from R 1 073 = R 160.95 ÔÇö math checks out).
4. **The Preview overlay capture is timing-sensitive.** My screenshot caught the "Assembling Engine BitstreamÔÇª" loading state. A second `waitForCanvas` settle + a longer hold (1500ÔÇô2000 ms) before the ACCEPT would catch a fully rendered PDF. Not blocking ÔÇö Task 9 spec exists for stress, the AI spec just needs the rendered overlay shot.
5. **Sidebar business label changed** from "Random Enterprise 5448 Ltd" (the 11:00 run) to "Sandbox Testing LLC" (this 15:43 run). The seeded business identity has been updated between sessions; `BIZ-6228` still resolves to client "Buckets & Spades". Worth confirming with Colin whether this is a planned rotation or drift.

**Resolution of "rewrite or delete" task (┬º2.4).** Rewritten on the new POM, full run PASSED, all 8 screenshots verified visually. Closing my own row from ┬º2.4.

### 2026-09-30 16:30 ÔÇö Antigravity (ZGem) ÔÇö Advanced per-row overrides: VAT-exempt + 10% discount + line-item notes

MODE: root IS_WORKTREE=unset E2E_AGENT=antigravity E2E port=3002. `npm run e2e:whoami` clean (port free, no run lock, wizard note current). Branch unchanged.

**Spec extension.** [`quote-creation-playwright-ai.spec.ts`](../../../src/tests/e2e/specs/quotes/quote-creation-playwright-ai.spec.ts) gained a Step 3b that exercises the advanced configuration panel per row, on Colin's request ("add a quote where the VAT is changed to exempt and some text added to the notes and a 10% discount"):

- **Row 0**: advanced panel opened, VAT status cycled `Standard VAT` ÔåÆ **`Exempt`** (one click per [`advanced-modifier-drawer.component.tsx:248-253`](../../../src/components/documents/quotations/wizard/steps/1-items/elements/advanced-modifier-drawer.component.tsx) and `AdvancedModifierDrawer.tsx:142-143` (file since retired), both cycle `STANDARD ÔåÆ EXEMPT ÔåÆ ZERO ÔåÆ STANDARD`); line-item notes filled via `textarea[name="line_items.0.notes"]`.
- **Row 1**: advanced panel opened (visible-only filter to defeat mobile/desktop duplicates per inventory ┬º1.2), 10% discount applied via the unnamed `input[type="text"][value="0.0%"]` field, sanity-asserted via `R 157.50` (R 175.00 ├ù 0.90) in the LINE TOTAL column.

The spec uses **raw `page.locator(...)` selectors** rather than routing through `QuotationWizardPage`, because Claude owns that POM per ┬º2.4 and the discount / VAT-status / notes interactions are not (yet) on the public surface. A `.methods.ts` extension to the POM would be a clean follow-up; flagging it for the next session.

**Run result.** `npm run test:e2e -- src/tests/e2e/specs/quotes/quote-creation-playwright-ai.spec.ts` ÔåÆ exit 0, `status: passed`, no `failedTests`. Auth first try (no cold-start flake). Run guard acquired and released port 3002 cleanly. **10 screenshots** archived to `C:\Users\colin\Downloads\Firebase Studio\Invoice Manager\Playwright\20260930-11\` ÔÇö the original 8 plus the 2 new advanced-panel shots:

- `ai-quote-04b-advanced-row0-exempt-notes.png` ÔÇö row 0 panel: VAT pill `EXEMPT`, `VAT BREAKOUT R 0.00`, notes `VAT exempt per SARS section 12(h) ÔÇö PWAI-MUO775F5. Customer is a foreign diplomat.`
- `ai-quote-04c-advanced-row1-discount.png` ÔÇö both panels open: row 1 shows `% DISCOUNT 10.0%`, `DISCOUNT VALUE R 17.50`, `STANDARD VAT`, `VAT BREAKOUT R 23.63`, `LINE TOTAL R 157.50`.

**Math sanity (the spec asserts these implicitly via the LINE TOTAL and the index page).** Items:

1. AI Item 1 ÔÇö `AI Item 1 ÔÇö PWAI-MUO775F5`, 2 ├ù R 250.00 = R 500.00, **EXEMPT** (no VAT contribution).
2. AI Item 2 ÔÇö `AI Item 2 ÔÇö PWAI-MUO775F5`, 1 ├ù R 175.00, **ÔêÆ10%** = R 157.50, VAT = R 157.50 ├ù 15% = R 23.625 Ôëê R 23.63.
3. AI Item 3 ÔÇö `AI Item 3 ÔÇö PWAI-MUO775F5`, 4 ├ù R 99.50 = R 398.00, STANDARD VAT = R 398.00 ├ù 15% = R 59.70.

Ledger: SUBTOTAL R 500.00 + R 157.50 + R 398.00 = **R 1 055.50** Ô£ô. VAT (15%) = R 23.625 + R 59.70 = R 83.325 Ôëê **R 83.32** Ô£ô. GRAND TOTAL R 1 055.50 + R 83.32 = **R 1 138.83** Ô£ô. Index page screenshot confirms QT-2026-09-005 = R 1 138.83.

**Observations & lessons (worth promoting).**

1. **`value="0.0%"` attribute selector is brittle for the discount input.** After `fill("10")`, React updates the DOM `value` attribute away from "0.0%", so any follow-up action (blur, Tab, second fill) against the same selector becomes stale. The fix is to grab the element handle via `await locator.elementHandle()` before filling and operate on the handle thereafter. Worth a lesson (`L-N+1`).
2. **Mobile deck duplicates desktop expand buttons.** Both renders mount (CSS shows one), so `getByRole(...).nth(N)` is ambiguous. Always intersect with `:visible` (or scope to a `:visible` filter) before indexing. Worth a lesson.
3. **VAT status cycle is now verified live**, contradicting the "do not rely on" note in `wizard-input-inventory.md` ┬º5. Update ┬º1.3 of that note from "VAT status: button, text `Standard VAT`" to "button, text cycles Standard VAT ÔåÆ Exempt ÔåÆ Zero Rated ÔåÆ Standard VAT (one click each; confirmed 2026-09-30 by Antigravity spec)." Bumping `verified_at` to current HEAD `2d66bfc` is NOT needed ÔÇö the underlying component files are unchanged.
4. **Discount % field is a NAMELESS input with default `value="0.0%"`.** The inventory ┬º1.3 called this out as "unnamed text input (form path `line_items.N.discount_rate`)". Confirmed live.
5. **Index page now shows 5 quotes (4 from prior runs + today's QT-2026-09-005).** Sandbox quota for quotations is not constrained like invoices (inventory ┬º4.1 only flags the 5 invoices/month invoice cap). Quoting pressure is safe.

**Closing my ┬º2.4 row, final state.** AI capture spec is the canonical end-to-end Quotation exercise for the root checkout: 10 screenshots, 4 wizard phases (Line Items ÔåÆ advanced overrides ÔåÆ Options ÔåÆ Preview ÔåÆ persisted index), 1 real mutation, ledger math sanity-checked visually. Next session can either promote the lessons above or move on to invoices.

### 2026-10-01 ÔÇö Antigravity (ZGem) ÔÇö Review pass per Claude's brief

MODE: root IS_WORKTREE=unset E2E_AGENT=antigravity E2E port=3002. Branch unchanged. `npm run e2e:whoami` clean (port free, no run lock, wizard note current at `verified_at = 063e6f8`).

**Brief processed (per [`2026-10-01-brief-quotation-test-review.md`](./2026-10-01-brief-quotation-test-review.md)).** Outcome per checklist item:

| Brief ┬º4                                       | Status                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Keep `quote-creation-playwright-ai.spec.ts` | Kept. Replaced with L51-tagged title + comments now use "Selected client" / "Add line item" (no "+") / "Document options" wording.                                                                                                                                                                                                                                                        |
| 2. Move raw selectors behind the POM           | Done. Extended [`QuotationWizard.page.ts`](../../../src/tests/e2e/page-objects/QuotationWizard.page.ts) with `openAdvancedPanel()`, `cycleRowVatStatus()`, `setRowDiscountPercent()`, `setRowNotes()`. All four anchor on the row's `textarea[name="line_items.N.notes"]` + XPath ancestor (NOT `nth(N)` against `^expand advanced`), defeating the state-vs-index bug discovered live.      |
| 3. Pagination                                  | Done. [`QuotationsPage.expectRowVisible()`](../../../src/tests/e2e/page-objects/QuotationsPage.page.ts) now clicks "All" status filter to clear the status narrowing, then iterates `Next` until the row is found. **L67 pattern adapted** ÔÇö header search was a dead end because the placeholder is "Search by quote no. or client..." (project_title is not searchable; see Run 03 below). |
| 4. Ledger numeric assertions                   | Done. New step `Assert ledger numerics` checks `R 1 055.50` / `R 83.32` / `R 1 138.83` (subtotal / VAT / grand total). All asserted in `ai-quote-04d-ledger-asserted.png`.                                                                                                                                                                                                                |
| 5. Update wizard-input-inventory.md ┬º1.3       | Done. The VAT status row reads `ÔÇó One click ÔåÆ Exempt ÔåÆ Zero Rated ÔåÆ Standard VAT. Cycle confirmed 2026-10-01 by Antigravity`. ┬º5 "not yet verified" entry for the cycle removed; discount-% Ôåö discount-value coupling still listed.                                                                                                                                                       |
| 6. L66/L67/L48 follow-through                  | No `waitForTimeout` before screenshots; L48-style escape hatches (placeholders + `:visible`) still used; L67 pagination handled in POM.                                                                                                                                                                                                                                                   |
| 7. Run all three quote specs + drift check     | `npm run e2e:wizard-drift` clean (verified at `063e6f8`); AI spec **PASSED** (Run 04, 11 screenshots); `quote-creation-smoke.spec.ts` PASSED.                                                                                                                                                                                                                                             |
| 8. Record results + add index row              | This entry + index row added below.                                                                                                                                                                                                                                                                                                                                                       |

**Run history (root/3002, this session)**

| Run | Spec                              | Result                                                                                                                                                                                                                                                                        |
| --- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 02  | AI spec, first attempt            | Failed at Step 3b: `cycleRowVatStatus(0)` opened row 0 then `setRowNotes(0)` re-called `openAdvancedPanel(0)` which, because row 0 was already collapsed-to-open, accidentally opened row 1 (state-vs-index bug). 5 screenshots captured.                                     |
| 03  | AI spec, after POM scope fix      | Failed at Step 7: `expectRowVisible` filtered by project_title via the header search box, but the placeholder is "Search by quote no. or client..." ÔÇö search does NOT match project_title. Table showed "No results." 10 screenshots, including the new ledger-asserted shot. |
| 04  | AI spec, after pagination rewrite | **PASSED** with 11 screenshots. New `QT-2026-10-007` for Buckets & Spades at R 1 138.83, project title `Playwright AI Capture PWAI-MUPOOL8L`, status Awaiting Acceptance.                                                                                                     |
| 05  | `quote-creation-smoke.spec.ts`    | PASSED.                                                                                                                                                                                                                                                                       |

**Three findings (worth promoting)**

1. **State-dependent nth() is a footgun on toggle UIs.** `nth(N)` against a filter that matches by state ("Expand" vs "Collapse") shifts indices whenever any prior row toggles. The fix: anchor on a stable identity per row (the `register`-bound `textarea[name="line_items.N.notes"]` + XPath ancestor) instead of by filter position. Bug discovered live during the brief's review pass.
2. **Header search input is scope-limited.** The placeholder "Search by quote no. or client..." tells the truth ÔÇö search only matches quote_no and client_name. `project_title` is **not** searchable through the header filter. Callers needing a project-title lookup must iterate pagination instead.
3. **Business name rotates between sessions.** Today's "Dynamic Client 0091" replaced yesterday's "Sandbox Testing LLC". Both are sandboxed identities; the seeded BIZ-6228 client "Buckets & Spades" is the only stable fixture. Specs should not assert business name.

**Closing the ┬º4 loop.** Spec is ready to commit (was previously untracked). The brief asked "keep and commit or retire" ÔÇö answer: keep and commit; the spec now owns the canonical end-to-end capture + ledger assertion for Quotation, covers advanced-panel interactions, validates the pricing engine's math, and is self-contained (no raw selectors in the spec body).
