# 🏛️ The 9 Quality Pillars Constitution

> **Version:** v2.0.0 (Binary Loop Edition)  
> **Status:** Authoritative Governance Contract  
> **Jurisdiction:** CodeSentry Rules Judiciary & AGem Gatekeeper  
> **Distribution:** Injected into consumer repos via `npx codesentry sync`

---

## 📋 Executive Overview

The **9 Quality Pillars** are statutory laws governing every repository operating within our sovereign two-part AI agent foundry. No Pull Request may land on `develop` or `main` without satisfying all 9 Pillars. Verification is binary: either a contract passes (Exit Code 0) or it fails.

```
                     ┌────────────────────────────────────────┐
                     │          HUMAN ARCHITECT (YOU)         │
                     │  Strategic Scoping & Binary Acceptance │
                     └───────────────────┬────────────────────┘
                                         │
                                         ▼
                     ┌────────────────────────────────────────┐
                     │       ANTIGRAVITY GEMINI (AGem)        │
                     │       Architect & Gatekeeper           │
                     │  • Grooms v2.0.0 Binary Epics          │
                     │  • Stages .agent-relay/DISPATCH.json   │
                     │  • Audits diffs, runs E2E, merges PRs  │
                     │  • Maintains CodeSentry 9 Pillars      │
                     └───────────────────┬────────────────────┘
                                         │
                           DISPATCH.json / Git Branch
                                         │
                                         ▼
                     ┌────────────────────────────────────────┐
                     │          CLAUDE CODE (BUILDER)         │
                     │         Precision Code Engine          │
                     │  • Operates in isolated Git worktree   │
                     │  • Modifies ONLY allowed_files         │
                     │  • Executes local smoke & unit tests   │
                     │  • Updates state to READY_FOR_AUDIT    │
                     └────────────────────────────────────────┘
```

---

## ⚡ Master Summary Table

|     #     | Pillar                       | Law & Threshold                                                                               | Severity | Verification Command                                              |
| :-------: | :--------------------------- | :-------------------------------------------------------------------------------------------- | :------: | :---------------------------------------------------------------- |
| **OP-01** | **C74 File Gravity**         | No created or modified file may exceed 350 lines (`wc -l <= 350`).                            | 🔴 ERROR | `git ls-files 'src/**/*.{ts,tsx}' \| ForEach-Object { ... }`      |
| **OP-02** | **Blast Radius Bound**       | `git diff --name-only` must strictly match `allowed_files` in `DISPATCH.json`.                | 🔴 ERROR | `git diff --name-only origin/main...HEAD`                         |
| **OP-03** | **Zero `any` Tolerance**     | All TypeScript types must be explicit, inferred, or Zod-validated. Banned: `any`, `as any`.  | 🔴 ERROR | `npx tsc --noEmit` + ESLint `@typescript-eslint/no-explicit-any`  |
| **OP-04** | **Binary Done Contracts**    | Success is defined strictly by Exit Code `0` across typecheck, unit, and smoke E2E.           | 🔴 ERROR | `npm run test && npm run build`                                   |
| **OP-05** | **Diátaxis Documentation**   | Structural code changes require corresponding updates in `docs/reference/` or `docs/how-to/`. | 🟡 WARN  | Review diff includes corresponding `docs/` updates                |
| **OP-06** | **Air-Gapped IAM Isolation** | Enterprise Google Workspace data and credentials remain insulated from compute agents.        | 🔴 ERROR | Secret scan, multi-tenant scope check, zero hardcoded credentials |
| **OP-07** | **Defensive Null Coercion**  | Remote metrics must model `number \| null` with fallback UI, never deceitful `0`s.            | 🔴 ERROR | Static type audit of remote models & visual fallback assertions   |
| **OP-08** | **Worktree Quarantine**      | Builder execution occurs in dedicated worktrees (`../wt-epic-<id>`) off clean branches.       | 🔴 ERROR | `git rev-parse --git-dir` vs `--git-common-dir`                   |
| **OP-09** | **Dual-Agent Verification**  | Every PR requires independent verification and branch merge execution by AGem.                | 🔴 ERROR | PR merge author != PR builder branch creator                      |

---

## 🛡️ Detailed Pillar Specifications

### OP-01: C74 File Gravity (File-Length & Topographic Ceiling)

- **Hard Limit:** No executable logic file (React components, custom hooks, services, state machines, mutation handlers) may exceed **350 lines**.
- **Buffer Discipline:** Edits must use short 2-to-4 line anchors (Lesson C74). Never use unbounded multi-line context matches.
- **Carve-Outs:** Declarative contract registries (pure Zod schemas, TypeScript types/interfaces, static colour or lexicon token tables) without runtime hooks or execution side-effects are exempt from the 350-line auto-split (soft warning at 1,000 lines).
- **Prohibited Patterns:** `index.ts` / `index.tsx` barrel files are strictly forbidden; each module must be referenced directly by its specific filename.

### OP-02: Blast Radius Bound (Dispatch Compliance)

- **Law:** Modifying files outside the declared `allowed_files` list in `.agent-relay/DISPATCH.json` is a hard constitutional violation.
- **Enforcement:** Before submitting for audit (`READY_FOR_AUDIT`), the builder must run `git diff --name-only` against the base branch. Any unlisted file must be reverted immediately.
- **Scope Escalation:** If unpredicted file modifications are necessary, the builder must pause and request an updated `DISPATCH.json` from the Architect.

### OP-03: Zero `any` Tolerance (Strict Type Integrity)

- **Law:** The `any` keyword is prohibited across the codebase.
- **Rules:**
  1. Use `unknown` narrowed with Zod schemas or type guards.
  2. Banned: `as any`, `<any>`, and unratified `as unknown as T` casts.
  3. All external API inputs and webhook payloads must pass through Zod `.parse()` or `.safeParse()`.
  4. Use `import type` for type-only dependencies.

### OP-04: Binary Done Contracts (Zero Ambiguity)

- **Law:** "Done" is defined strictly by Exit Code `0`. There are no partial, probabilistic, or ambiguous done states.
- **Gates:**
  1. Typecheck: `npx tsc --noEmit` returns exit code 0.
  2. Lint: `npx eslint . --fix` returns exit code 0 with 0 errors.
  3. Tests: `npm run test` passes 100% of unit/integration specs.
  4. Build: `npm run build` generates artifacts without warnings.

### OP-05: Diátaxis Documentation (Self-Describing Architecture)

- **Law:** No architectural or structural code change lands without synchronous Diátaxis documentation updates.
- **Structure:**
  - `docs/tutorials/`: Learning-oriented guided walkthroughs.
  - `docs/how-to/`: Goal-oriented task recipes (e.g. `hermes-runbook.md`).
  - `docs/reference/`: Technical descriptions, APIs, schemas, and maps.
  - `docs/explanation/`: Conceptual background and architectural decision records.

### OP-06: Air-Gapped IAM Isolation (Tenant & Credential Security)

- **Law:** Zero compute agent access to enterprise Google Workspace data, production credentials, or un-scoped tenant data.
- **Rules:**
  1. Multi-tenant persistence reads and writes must explicitly bind the authenticated tenant identifier (`business_id`).
  2. Zero raw credentials, service account JSON files, or live session tokens in git.
  3. No cross-tenant data leaks.

### OP-07: Defensive Null Coercion (Data Honesty)

- **Law:** Incomplete or uncalculated remote financial/operational metrics must model `number | null`, rendering deliberate fallback UI (skeleton loaders, badges, dashes), never deceptive zeroes (`0` or `R0.00`).
- **Rules:**
  1. Coercion of `null` or `undefined` to `0` inside presentation logic without explicit business intent is prohibited.
  2. Currency formatting must explicitly handle null states gracefully.

### OP-08: Worktree Quarantine (Isolated Execution)

- **Law:** All feature implementation occurs in isolated Git worktrees (`../wt-epic-<id>`) branched off a pristine base branch.
- **Rules:**
  1. Never edit directly on dirty repository roots.
  2. Worktree branches isolate dependencies, local test artifacts, and file locks.
  3. Once merged by AGem, worktrees are cleanly pruned.

### OP-09: Dual-Agent Verification (Adversarial Evaluator-Optimizer Loop)

- **Law:** No agent audits or merges its own code.
- **Roles:**
  - **Claude Code (Builder):** Operates inside the isolated worktree, implements the scoped feature within `allowed_files`, runs local tests, and signals `READY_FOR_AUDIT`.
  - **AGem (Architect & Gatekeeper):** Reads the diff, audits compliance with the 9 Pillars, runs end-to-end verification, merges the Pull Request, and clears state.

---

## 🛑 Escalation & Pause & Confer

If an automated check fails or an implementation path conflicts with these Pillars:
1. **DO NOT** use `--no-verify`, `eslint-disable`, or suppressive typecasts.
2. Halt execution immediately.
3. Prepare a concise report: (a) Failing check & trace, (b) Files affected, (c) Proposed resolution.
4. Escalate to the Human Architect (Colin) for formal ratification.
