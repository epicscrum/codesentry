# 2026-09-30 ÔÇö E2E Lessons L66 & L67: Save Progress needs a real change; list pages need seeded data + visible anchors

**Author:** Claude Code (VS Code), with Colin's manual findings
**Applies to:** every agent writing or editing Playwright specs (Antigravity and Claude Code)
**Canonical lessons (vault):** [L66 *(not present in universal vault; lessons L66/L67 are downstream extensions of `examples/invoice-manager-reference/`)*] ┬À [L67 *(not present in universal vault; lessons L66/L67 are downstream extensions of `examples/invoice-manager-reference/`)*] ÔÇö also in `.cline/lessons/00-master-index.md`.

MODE: root  IS_WORKTREE=unset  E2E port=3002

---

## Rules to follow when writing E2E specs

1. **Save Progress only after a real change (L66).** On the Organisation wizard (`/template`) and the Client create wizard, both "Save Progress" buttons (step-nav header icon + footer bar) are disabled until the form is dirty, and a no-op save shows nothing. Read the stored value and pick a *different* one (the org matrix now alternates Tax Cycle Start January Ôçä February). All personas share the one sandbox business (`colin+sandbox@homeinvestor.co.za`), so static persona data makes every repeat a no-op.
2. **Success signal = the wizard returns to step 1 (Identity) (L66).** The "Save Progress Complete" toast lasts ~2s and is racy, especially on mobile.
3. **Locate a VISIBLE, ENABLED save button and click it normally (L66).** `button[title="Save Progress"]:visible:enabled`. Never use `force: true` to get past an actionability failure; it hides "the element is not where you think" (at 390px the old `footer ÔÇªfirst()` was at yÔëê1648 on an 844px screen).
4. **Seed the data first (L67).** Before asserting a list page shows a record, create it: a delivery note needs an invoice and then a **full** delivery note (start with a full one). Do this in the spec's setup, not by hand.
5. **Never take `.first()` of a multi-match locator without `:visible` (L67).** Desktop and mobile variants both mount; the first DOM match can be the hidden one. Symptom: `N ├ù locator resolved to <ÔÇª>` then `unexpected value "hidden"`.

## What was fixed

| Test | Root cause | Fix |
| ---- | ---------- | --- |
| Preflight Mobile ÔåÆ Delivery Notes | Anchor union's `.first()` was a hidden desktop search input (data was present) | `preflight-routes.ts`: `.and(p.locator(":visible")).first()`; passes desktop/tablet/mobile |
| Org Settings Matrix ÔåÆ `[B_MAX] @ mobile` | (a) static persona made repeat saves a no-op; (b) footer Save `.first()` + `force:true` clicked an off-screen element on mobile | Alternate Tax Cycle Start; click a visible+enabled Save; assert return to Identity. All 6 cases pass |

## For Antigravity

Re-read L66/L67 before touching `02-org-settings-matrix.spec.ts`, `preflight-routes.ts`, or any spec that saves a wizard or asserts a list page. If you add a spec for the Client create wizard's "Save Progress", apply rules 1 and 2 there too.

## Results Format

IDE: VS Code (Claude Code)
IS_WORKTREE / port / web-server command: unset / 3002 / `next dev -p 3002`
Spec(s) covered: specs/org-settings/02-org-settings-matrix.spec.ts (6/6 pass), specs/preflight/preflight-{desktop,tablet,mobile}.spec.ts delivery-notes (3/3 pass)
Live-DOM anchors: `button[title="Save Progress"]:visible:enabled`; `input[name="business_contact_person"]` (Identity step, post-save)
Persona used: B_MAX "Apex Solutions (Pty) Ltd" (shared sandbox business)
Open questions: none for these two tests; a seeded delivery-note setup step is still not automated (rule 4)
Auth flaky on cold start: yes (unchanged, 30s wait)
Proposed next step: Colin's call: Step B (tokenise wizard strings) and pruning `wizard-shared.constants.ts`
