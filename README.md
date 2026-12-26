# CodeSentry Core Engine — Sovereign Loop Governance & Skill Harness

> **Last Updated:** 2026-11-12
> **Version:** v2.2.0 (Rule Packs Edition)
> **Owner:** System Architect (AGem) & Rules Gatekeeper (CodeSentry)
> **Constitutional Reference:** `AGENTS.md` §1 & `.agentrules` §1.1
> **Distribution:** Standalone Template Repo & NPM CLI (`@colin/codesentry`)

Welcome to the **CodeSentry Core Engine**. This repository provides the project-agnostic governance baseline, autonomous skill harness, and pre-commit verification shield for any repository operating within our sovereign two-part AI agent foundry.

---

## What's Inside

| Section / Path                | Purpose                                                                                     |
| :---------------------------- | :------------------------------------------------------------------------------------------ |
| `AGENTS.md`                   | Universal external AI agent contract (AGem, Claude Code, Cursor, CI/CD)                     |
| `.agentrules` / `.clinerules` | IDE-level constitution (governance, circuit breaker, editing bounds, C74 ceiling)           |
| `.agents/`                    | Agent governance ledger (persona briefs, 9 Pillars, lessons vault, portable skills catalog) |
| `@epicscrum/agent-framework`  | External package (v2) providing task packets, claims, handoffs, and validation (superseded the legacy `.agent-relay/DISPATCH.json` buffer) |
| `.vscode/`                    | Hardened VS Code workspace configuration (schemas, settings, tasks, launch hooks)           |
| `.idx/`                       | Cloud sandbox runtime (Nix manifest, port registry, extension pack)                         |
| `.husky/pre-commit`           | Automated pre-commit gate (CodeSentry scan + ESLint + `tsc` typecheck chain)                |
| `scripts/`                    | Tooling & observability (preflight probe, session telemetry, circuit breaker, copy linter)  |
| `bin/cli.mjs`                 | Package CLI (`npx codesentry init / sync / scan / health`) for consumer app installation    |
| `codesentry/`                 | App-agnostic static-analysis engine: 8 category rule packs, scanner, health check           |

---

## 1. The Two-Part Loop Engineering Workflow

Development across all ecosystem repositories operates as a closed, adversarial evaluator-optimizer loop between two specialized agents. **No agent audits or merges its own code.**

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

### Physical State Mediation (`@epicscrum/agent-framework` v2)

State does not live in ephemeral chat memory. Task packets, claims, handoffs, and validation are externalized via **`@epicscrum/agent-framework` v2**, which supersedes the legacy `.agent-relay/DISPATCH.json` buffer used in earlier versions. See that package's documentation for the task packet schema and state-machine details.

---

## 2. Constitutional Anchors & The 9 Quality Pillars

All participating repositories must satisfy the 9 Quality Pillars enforced by CodeSentry before code lands on `develop`:

|     #     | Pillar                       | Verification Law                                                                              |
| :-------: | :--------------------------- | :-------------------------------------------------------------------------------------------- |
| **OP-01** | **C74 File Gravity**         | No created or modified file may exceed 350 lines (`wc -l <= 350`).                            |
| **OP-02** | **Blast Radius Bound**       | `git diff --name-only` must strictly match `allowed_files` in `DISPATCH.json`.                |
| **OP-03** | **Zero `any` Tolerance**     | All TypeScript types must be explicit, inferred, or Zod-validated.                            |
| **OP-04** | **Binary Done Contracts**    | Success is defined strictly by Exit Code `0` across typecheck, unit, and smoke E2E.           |
| **OP-05** | **Diátaxis Documentation**   | Structural code changes require corresponding updates in `docs/reference/` or `docs/how-to/`. |
| **OP-06** | **Air-Gapped IAM Isolation** | Enterprise Google Workspace data and credentials remain insulated from compute agents.        |
| **OP-07** | **Defensive Null Coercion**  | Remote metrics must model `number \| null` with fallback UI, never deceitful `0`s.            |
| **OP-08** | **Worktree Quarantine**      | Builder execution occurs in dedicated worktrees (`../wt-epic-<id>`) off clean branches.       |
| **OP-09** | **Dual-Agent Verification**  | Every PR requires independent verification and branch merge execution by AGem.                |

---

## 3. Quick Start & Consumer Adoption

### Option A: Install via Scoped NPM CLI (Consumer Repos)

In an existing application:

The package is published to npm as `@epicscrum/codesentry` (or can be installed from GitHub):

```bash
# 1. Add as a development dependency, pinned to an exact version (recommended for consumer apps)
npm install -D --save-exact @epicscrum/codesentry

#    Or pin to a release tag on GitHub:
#    npm install -D github:epicscrum/codesentry#v3.2.0
#    Private fork? Use SSH: npm install -D git+ssh://git@github.com/<org>/<repo>.git

# 2. One-time bootstrap: .agents/ governance + skills, codesentry.config.mjs,
#    npm scripts (codesentry:scan / :health / :sync) and .gitignore entry.
#    Idempotent — never overwrites an existing config or script.
npx codesentry init

# 3. Scan the codebase against the 8 rule categories (report → .codesentry/report.json)
npx codesentry scan

# 4. Later: pull updated governance and skills
npx codesentry sync
```

To update an installed copy later: `npm update @epicscrum/codesentry` (or re-run the install command with a new `#tag`), then `npx codesentry sync`.

See [§3.1](#31-codesentry-engine--rules--configuration) for scan flags, configuration and the rule catalogue. For guidance on choosing and pinning packages in consumer apps, see the [EpicScrum Package Selection Guide](https://github.com/epicscrum/EpicScrum/blob/main/docs/package-selection-guide.md).

### Option B: Bootstrap a Greenfield Project (Template Repository)

```bash
# 1. Clone into a new repository
npx degit <org>/codesentry-core my-new-project
cd my-new-project

# 2. Verify Node runtime (.nvmrc specifies Node 20+)
nvm use

# 3. Install dependencies
npm install

# 4. Run the 5-phase preflight probe
bash scripts/codesentry-preflight.sh
```

### 3.1 CodeSentry Engine — Rules & Configuration

The engine runs from `node_modules` against the **consumer** repo (current directory). It has zero runtime dependencies beyond Node ≥ 20.

```bash
npx codesentry scan                          # all categories, all domains
npx codesentry scan --category=security      # one category (repeatable)
npx codesentry scan --max-warnings=0         # CI gate: fail on any warning
npx codesentry scan --no-write --quiet       # summary only, no report file
npx codesentry health --strict               # rule-pack integrity (drift, invalid / duplicate rules)
```

Exit codes: `0` clean · `1` error findings (or warnings above `--max-warnings`) · `2` config/IO failure.

**Configuration.** `codesentry.config.mjs` at the consumer repo root is deep-merged over the defaults in [`codesentry/config/codesentry.config.mjs`](codesentry/config/codesentry.config.mjs). Objects merge and arrays replace. Every rule accepts `disabled`, `severity`, `include` and `exclude` (globs), plus its own options. Project-specific rule packs can live in `defaults.customRulesDir` (`<dir>/<category>/index.mjs`). A full real-world example is in [`examples/invoice-manager-reference/codesentry.config.mjs`](examples/invoice-manager-reference/codesentry.config.mjs).

| Category        | Pillar | Rules                                                                                   |
| :-------------- | :----: | :-------------------------------------------------------------------------------------- |
| `structure`     |   01   | `file_gravity_ceiling` (350 lines, exemptions), `orphan_check` (Knip or regex graph), `mislocated_citizen`, `missing_role_suffix` |
| `schemas`       |   02   | `zod_schema_convention` (`PascalCaseSchema`), `schema_zod_presence`                      |
| `typeSafety`    |   03   | `explicit_any`, `ts_suppression`                                                         |
| `designSystem`  | 04, 05 | `spacing_tokens`, `raw_hex_colors`                                                       |
| `localization`  |   06   | `locale_spelling` *(opt-in: `dialect`)*, `direct_currency_formatting` *(opt-in: `locales`)* |
| `utility`       |   07   | `utility_naming_convention`, `floating_point_currency`                                   |
| `security`      |   08   | `hardcoded_secret` (redacted in reports), `eval_prohibition`, `dangerous_html`           |
| `runtimeSafety` |   09   | `action_resilience_armor`, `console_log_in_actions`, `empty_catch`                       |

**Programmatic use / custom rules:**

```js
import { scan, runOrphanCheck, appliesTo, scanLines } from "@colin/codesentry";
// rule contract: { id, description, global?, scan(content, rel, ctx) => Finding[] }
// Finding:       { rule, severity: "error"|"warn"|"info", targetToken, snippet, recommendation, meta? }
```

### 3.2 Verification

Before publishing or merging, run:

```bash
npm run health   # rule-pack integrity (drift, invalid / duplicate rules)
npm test         # node:test suite
npm run smoke    # ESM entry-point imports + `bin/cli.mjs --help` sanity check
```

All three must exit `0`. The `publish` workflow (`.github/workflows/publish.yml`) runs them in that order before `npm publish`.

> **Note:** `examples/` currently contains an app-specific reference project. Replacing it with a generic, app-agnostic example is a tracked follow-up — do not delete `examples/` in the meantime.

---

## 4. Preflight & Runtime Tooling

The `scripts/` directory provides operational tooling shared by both agents:

```bash
# 5-Phase Diagnostic Probe (node, npm, rg, jq, writability, codesentry health)
bash scripts/codesentry-preflight.sh

# Static CodeSentry Rule Audit
npx codesentry scan

# South African English Constants & Copy Linter (max 8 words per label)
node scripts/constants-copy-lint.cjs src/lib/constants/
```

### Circuit Breaker & Telemetry

- `scripts/zgem-circuit-breaker.ts`: Enforces a 20% token burn halt, preventing runaway agent loops from exhausting context windows.
- `scripts/zgem-session-log.ts`: Emits NDJSON session logs capturing tool call latency, error rates, and file touch diffs.

---

## 5. Skills Catalog & Extension Protocol

Capabilities are encapsulated as portable JSON manifests and guidelines housed in `.agents/skills/`.

```
templates/.agents/
├── rules/
│   └── 9-pillars.md                 # The 9 Quality Pillars constitution
├── skills/
│   ├── index.json                   # Central skill registry & tier mappings
│   ├── rules.json                   # Gatekeeper: 9 Pillars & dispatch audit enforcement
│   ├── docs.json                    # Scribe: Diátaxis framework & documentation engine
│   ├── architect.json               # Scoper: binary epic authoring & boundary definition
│   └── catalog/                     # Extended domain skills & external GitHub imports
│       ├── tdd/SKILL.md
│       ├── code-review/SKILL.md
│       └── deep-module/SKILL.md
└── schemas/
    ├── zgem-catalog.schema.json     # Schema for index.json
    └── zgem-skill.schema.json       # Schema for individual skill manifests
```

### Registering a New Project Skill

When authoring or importing a new skill from an external repository:

1. Draft the skill definition matching `.agents/schemas/zgem-skill.schema.json`.
2. Place the documentation manifest at `.agents/skills/catalog/<skill_id>/SKILL.md`.
3. Validate the manifest against the JSON schema:
   ```bash
   node -e "const Ajv=require('ajv');const ajv=new Ajv({strict:false});const s=JSON.parse(require('fs').readFileSync('.agents/schemas/zgem-skill.schema.json','utf8'));const c=JSON.parse(require('fs').readFileSync('.agents/skills/index.json','utf8'));console.log(ajv.compile(s)(c.skills.find(x=>x.skill_id==='<your-id>'))?'OK':'FAIL');"
   ```
4. Register the entry in `.agents/skills/index.json` under `skills[]`.
5. Increment `catalog_version` and update `last_updated`.

---

## 6. Product Roadmap & Backlog Cadence (GitHub Projects V2)

Backlog prioritization is maintained via **GitHub Projects V2**, mapping directly to our physical state machine:

```
[ 1. Backlog / Draft ] ──► [ 2. Queued (DISPATCH.json) ] ──► [ 3. Builder Active (Worktree) ]
                                                                        │
[ 5. Completed (Merged) ] ◄── [ 4. AGem Gate Audit ] ◄──────────────────┘
```

### Impact vs. Effort Prioritization Grid

- **Impact Rating:** `P0 - Critical Infrastructure`, `P1 - High Business Value`, `P2 - Feature / Flow`, `P3 - Polish / Cosmetic`.
- **Effort Scope:** `Sprint (1–2 days)`, `Epic (3–5 days)`, `Multi-Epic Milestone`.

### The 80/20 Maintenance Cadence

To prevent technical debt accumulation, development follows a strict 80/20 cadence:

- **80% (Sprint Loops 1–3):** Feature epics, domain modules, and core product capabilities.
- **20% (Sprint Loop 4):** Reserved exclusively for an `EPIC-AUDIT` or `EPIC-VARIOUS` dispatch. Claude and AGem clear knip orphan exports, upgrade dependencies, and resolve backlog defects before new features are scheduled.

---

## License & Ownership

Internal Foundry Infrastructure. All rights reserved. Managed under sovereign Google Workspace perimeter governance (`yourbusinessdomain.com`).
