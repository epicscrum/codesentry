# Cross-IDE E2E Coordination

> **Audience:** Antigravity (ZGem) and VS Code (Claude Code) when running Playwright E2E tests.
> **Purpose:** Append-only coordination ledger so both agents can build on each other's E2E work without contention or lost context.
> **Read before:** authoring a new Playwright spec, substantially updating an existing spec, debugging a shared failure, or coordinating a fix to a shared page object.

---

## 1. Why This Folder Exists

Vitest already has ~300 tests that have evolved collaboratively across many sessions without contention. The same is achievable for Playwright E2E if the **reasoning** behind each spec is durable.

This folder is the **single source of truth** for that reasoning. Spec history lives in git (`git log --follow <spec>`); durable rules live in `.cline/lessons/vault/`; everything in between ÔÇö per-spec context, live-DOM assumptions, observed failures, open questions, the why-not-just-the-what ÔÇö lives here.

**Append-only ledger, NOT a lock manager.** No agent acquires a lock before editing a shared page object or a spec. Both agents append, and the next agent reads prior entries before starting.

---

## 2. Folder Layout

```
docs/reference/cross-ide/
README.md                          you are here (entry rules, template, lessons)
00-index.md                        chronological index of all entries (create when >3 entries exist)
YYYY-MM-DD-<topic>.md             one file per session, finding, or repair
```

Do NOT nest per-IDE subfolders. The whole point is that both agents read the same files. Append-only ÔÇö never delete a prior entry, even when superseded. If a finding is superseded, append a dated note pointing to the new entry.

---

## 3. When to Append an Entry

### 3.1 Create a new file when

- You author a new Playwright spec under `src/tests/e2e/**` (or its `specs/` sub-tree).
- You substantially refactor a spec (changed selectors, changed persona, changed step ordering, added a new screenshot boundary).
- You observe a shared failure across both IDEs (e.g. an auth cold-start flake, a wizard anchor regression) that warrants a coordinated fix.
- You complete a coordinated repair on a shared page object (`LoginPage.page.ts`, `QuotationWizard.page.ts`, `auth.setup.ts`, `playwright.config.cjs`).

### 3.2 Append a dated note to an existing file when

- You observed a non-trivial issue in a spec you did NOT author (e.g. Antigravity's 2026-09-30 finding that `project_title` is on the Options tab, not Line Items, in `quote-creation-smoke.spec.ts`). The spec's owner sees the note on their next session.
- You completed a repair on a shared page object that other specs depend on.
- You confirmed (or refuted) an open question from a prior entry.

Append format: a `### YYYY-MM-DD HH:MM - <agent> - <one-line subject>` subsection at the bottom of the relevant entry file. Keep it short.

---

## 4. Mandatory Entry Template

Every entry MUST end with a `## Results Format` block in this exact shape so replies across IDEs are scannable:

```
## Results Format

IDE: <Antigravity | VS Code>
IS_WORKTREE / port / web-server command: <set | unset> / <3001|3002|3003|3004> / <npm run dev | npm run dev:e2e | npm run dev:claude>
Spec(s) covered: <comma-separated spec paths under src/tests/e2e/>
Live-DOM anchors: <the stable selectors each step waits on>
Persona used: <which seeded CRM client / persona; e.g. BIZ-6228 = "Buckets & Spades">
Open questions: <anything the next agent should verify>
Auth flaky on cold start: <yes | no | unknown>
Proposed next step: <one-line handoff to the other agent or Colin>
```

The fields `Live-DOM anchors` and `Persona used` are the most under-appreciated: they are exactly the information the next agent needs to skip a half-hour of "where does this project title input actually live" archaeology.

---

## 5. Lesson Promotion Rule

If a finding survives **two consecutive sessions** (e.g. the wizard has no Setup/Builder/Review headings, the auth handshake is cold-start flaky, the wizard's Options tab owns `project_title` and expiry date), the agent that observed the repetition MUST promote it to a durable lesson:

1. Create `L<n>-<slug>.md` under `.cline/lessons/vault/`.
2. Append a row to `.cline/lessons/00-master-index.md` (ID, Domain, Keywords, 1-Sentence Law, Vault Link).
3. Reference the lesson ID from the cross-ide entry that discovered it.

Lessons are global rules that survive a session change. Cross-ide entries are session-scoped reasoning. Use the right one.

---

## 6. Port & Runtime Quick Reference

The runtime invariant is **at most one process binds port 3002 at a time, and at most one binds port 3004 at a time.** Worktrees exist to make that possible when two IDEs run concurrently.

| Setup                                     | Manual dev port             | E2E port                                      | Web-server command                                                |
| ----------------------------------------- | --------------------------- | --------------------------------------------- | ----------------------------------------------------------------- |
| Root, Antigravity only                    | 3001 (`npm run dev`)        | 3002 (`npm run dev:e2e`)                      | `npm run dev:e2e`                                                 |
| Root, Antigravity + VS Code (no worktree) | 3001 shared                 | **3002 shared ÔåÆ sequential runs mandatory** | `npm run dev:e2e`                                                 |
| Root + VS Code worktree                   | 3001 (root)                 | 3002 (root E2E)                               | `npm run dev:e2e`                                                 |
| VS Code worktree alone                    | 3003 (`npm run dev:claude`) | 3004                                          | `next dev -p 3004` (started by Playwright from the resolved port) |

When VS Code runs E2E in the same checkout without a worktree, runs must be strictly sequential because both will bind 3002, share `.auth/user.json`, share `test-results/`, and share the external screenshot batch folders under `C:\Users\colin\Downloads\Firebase Studio\Invoice Manager\Playwright\YYYYMMDD-NN\`.

---

## 7. Screenshot Archive Contract

All E2E screenshots are archived by the [`screenshot-archive.helper.ts`](../../../src/tests/e2e/helpers/screenshot-archive.helper.ts) helper to:

```
C:\Users\colin\Downloads\Firebase Studio\Invoice Manager\Playwright\YYYYMMDD-NN\
```

- **YYYYMMDD** = today's date (local time).
- **NN** = run number, zero-padded to 2 digits, incremented per playwright invocation. Computed by scanning the archive root for the highest existing NN under today's date.
- **Filenames** are the isolation unit within a run. Callers MUST pass a unique, self-describing filename (a leading step number + what was captured, e.g. `01-client-search.png`, `02-line-items.png`, `03-review.png`).

A single Playwright invocation typically produces 1ÔÇô20 screenshots depending on the spec. When inspecting a prior session's work, check the most recent `2026MMDD-NN` folder for that day.

---

## 8. Index Convention

When more than three entries exist, create `00-index.md` with this table:

```markdown
# Cross-IDE E2E Coordination ÔÇö Index

| Date       | Topic                                          | Author      | Status                                      |
| ---------- | ---------------------------------------------- | ----------- | ------------------------------------------- |
| 2026-09-30 | Quotation-creation spec + wizard tab structure | Antigravity | Auth blocker identified; POM repair pending |
```

Sort newest-first. Add a row whenever you create a new entry file.

---

## 9. Worked Example

The first entry ([`cross-ide-e2e-2026-09-30.md`](../../../examples/invoice-manager-reference/cross-ide/cross-ide-e2e-2026-09-30.md)) demonstrates the full template in action. Use it as a reference when authoring your first new entry.

Key things it shows:

- **Section 3 environment verification**  record `IS_WORKTREE`, port, web-server command BEFORE running anything. If both IDEs are on the same port, sequential is mandatory.
- **Section 4 run history table**  chronologically ordered, one row per invocation.
- **Section 5 failure analysis**  separate environmental issues (auth flake) from code defects (`goToStep("Setup")` text anchor), separate DOM misunderstandings (wizard tab structure) from regressions (detached `ArrayBuffer`).
- **Section 6 sequenced repairs**  ordered by lowest-risk first, with explicit "one IDE only" callouts on shared page objects.
- **Section 8 Results Format block**  exactly the template from ┬º4 above.

---

## 9.1 Wizard Input Inventory & Drift Check

Before ANY E2E run: `npm run e2e:whoami` (mode, port, run lock, newest entries; a Playwright run guard now blocks two runs on one port ÔÇö set `E2E_AGENT` to label yours). Before writing or editing a Quotation/Invoice wizard spec: run `npm run e2e:wizard-drift`, then read [`wizard-input-inventory.md`](../../../examples/invoice-manager-reference/cross-ide/wizard-input-inventory.md) for the verified input names. Every entry must also declare its mode (`root` vs `worktree`) ÔÇö see [`2026-09-30-e2e-operating-model-and-quote-repair.md`](../../../examples/invoice-manager-reference/cross-ide/2026-09-30-e2e-operating-model-and-quote-repair.md) ┬º1.

---

## 9.2 E2E Lessons (read before writing specs)

Two vault lessons apply directly to Playwright work: **L66** (only click "Save Progress" after a real, different-from-stored change; success = wizard returns to step 1; never `force: true` past a visibility problem) and **L67** (seed the record ÔÇö a _full_ delivery note ÔÇö before asserting a list page; never `.first()` a multi-match locator without `:visible`). Summary and fixes: [`2026-09-30-e2e-lessons-save-progress-and-list-pages.md`](../../../examples/invoice-manager-reference/cross-ide/2026-09-30-e2e-lessons-save-progress-and-list-pages.md).

---

## 10. Pointers

- Operational runbook (worktree commands, junction setup, merge protocol): _see `docs/how-to/hermes-runbook.md` for the canonical worktree protocol_ (the optional `docs/how-to/multi-agent-worktree-setup.md` downstream brief is not part of this template)
- Playwright config & project matrix: [`playwright.config.cjs`](../../../playwright.config.cjs)
- Required-tests allowlist: [`src/tests/e2e/required-tests.cjs`](../../../src/tests/e2e/required-tests.cjs)
- Lesson vault: [`.cline/lessons/00-master-index.md`](../../../.cline/lessons/00-master-index.md)
- Pause & Confer protocol (when to halt and consult): [`AGENTS.md ┬º9`](../../../AGENTS.md)
