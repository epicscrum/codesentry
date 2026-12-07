# 2026-10-13: Tablet route coverage and list-column check (EPIC-VARIOUS-002 Task 9)

## 1. What was added

`src/tests/e2e/specs/routes-coverage-tablet.spec.ts`, registered in `required-tests.cjs` (#012b). It is **read-only**: navigation, screenshots and layout measurements. It creates no invoices, quotes or clients, so it cannot use the Free-plan sandbox quota.

- **Screenshots:** one per route (8) at 1024├ù768, archived by `archiveScreenshot` under `tablet-<route>` in the shared per-run folder. Theme and Brand Sync are left as the saved session has them.
- **Column check:** for Clients, Quotations, Invoices, Delivery Notes and Credit Notes at **1032px** wide: every `main table thead th` sits inside the viewport, and neither the page nor the table's holder scrolls sideways. Each test records how many header cells it measured.
- **Not covered:** the status-pill row (a deliberate scroll strip).

## 2. Environment (recorded before the run)

`npm run e2e:whoami`: root mode, `IS_WORKTREE` unset, E2E port 3002 free, no run lock. Run with `E2E_AGENT=claude-code`, `--project=chromium`, an anchored spec path (see the regex lesson: `--list` first; only `auth.setup.ts` and this spec were selected).

## 3. Run history

| Run | Selection | Result |
| :-- | :-- | :-- |
| 1 | whole spec (setup + 13 tests) | 14 passed (4.4 min) |
| 2 | `--grep "Tablet columns"` (setup + 5) | 6 passed; header cells measured: Clients 7, Quotations 8, Invoices 8, Delivery Notes 7, Credit Notes 7 |

## 4. Sandbox hygiene

Counts for `org_sandbox_pty` (staging) read with the Admin SDK before and after both runs were identical: invoices 23, quotations 12, clients 21, delivery-notes 1, credit-notes 0, payments 0. No residual documents.

## 5. Observations

- `ensureAuthenticated` reports "persisted session is stale, re-priming via loginAsUser" before almost every test, adding roughly 15 seconds each. Existing behaviour; not changed here. Open question for the next agent: is the stored session being invalidated by each re-prime?
- The first run passed with no failures, so no layout clipping exists at 1032px with the icon rail from Task 2.

## Results Format

IDE: VS Code (Claude Code)
IS_WORKTREE / port / web-server command: unset / 3002 / npm run dev:e2e (started by Playwright)
Spec(s) covered: src/tests/e2e/specs/routes-coverage-tablet.spec.ts
Live-DOM anchors: `PREFLIGHT_ROUTES[].getAnchor(page)` (shared); skeleton clearance; `main table thead th`
Persona used: sanctioned E2E sandbox identity (`org_sandbox_pty`)
Open questions: why the stored session is re-primed before almost every test
Auth flaky on cold start: no (re-prime succeeded every time)
Proposed next step: Colin to review; Task 9 can then be closed in `.cline/backlog-defects.md` (`TASK-2026-09-21-01`)
