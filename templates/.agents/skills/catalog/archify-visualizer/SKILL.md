@skill: archify-visualizer
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + 08-docs-ai
Persona: docs
Jurisdiction: .clinerules, .cline/docs/architecture/**, .cline/docs/tree/**, .cline/skills/index.json
Last Updated: 2026-09-15
Tier: core
Trigger Protocol: user-command
Token Budget: 4.0% of session quota
Vault Link: n/a

---

# 🗺️ archify-visualizer — Interactive System-Map & Architecture-Delta Visualizer

> **Target Persona:** `08-docs-ai` (Docs AI / Topology Cartographer)
> **Authority:** Archify CLI deterministic IR → HTML/SVG compiler
> (`npx archify`) + import-graph extraction under `.clinerules` §1.2
> (Zoo Codebase Index Protocol).
> **Status:** Active — Tier 2 **user-invoked** gap skill.
> **Invariants:** `auto_invoke: false`, `disable_model_invocation: true`,
> `trigger_protocol: "user-command"`.

---

## 1. HEADER METADATA

| Field                      | Value                                                                      |
| -------------------------- | -------------------------------------------------------------------------- |
| `skill_id`                 | `archify-visualizer`                                                       |
| `name`                     | Archify Visualizer — Interactive System-Map & Architecture-Delta Generator |
| `version`                  | `1.0.0`                                                                    |
| `target_persona`           | `08-docs-ai` (Docs AI / Topology Cartographer)                             |
| `tier`                     | `core`                                                                     |
| `auto_invoke`              | `false` (NEVER loaded automatically)                                       |
| `disable_model_invocation` | `true` (reachable only via explicit user command)                          |
| `trigger_protocol`         | `user-command` (e.g. `@skill:archify-visualizer` or `@skill:archify`)      |
| `domain`                   | `docs`                                                                     |
| `owner`                    | Rules Gem (CodeSentry) — 08-docs-ai (Topology Cartographer) co-steward     |
| `status`                   | `active`                                                                   |
| `last_updated`             | `2026-09-15`                                                               |
| `token_budget_pct`         | `4.0`                                                                      |
| `manifest_path`            | `.cline/skills/catalog/archify-visualizer/SKILL.md`                        |
| `output_schema`            | `report` (deterministic HTML/SVG interactive map artefact)                 |

### 1.1 Trigger Keywords

`archify-visualizer`, `system-map`, `visual-topology`, `ir-compilation`,
`interactive-map`, `topology-visualizer`, `@skill:archify-visualizer`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "invocation_method == 'explicit-user-command' (i.e. `@skill:archify-visualizer` typed by operator, NOT inferred from model-side heuristics)",
    "target_persona in ['08-docs-ai', '02-code-ai', '01-rules-ai']",
    "npx archify binary resolvable on PATH OR pinned via package.json devDependency",
    "git working tree reachable (delta-diff scope requires `git rev-parse` to succeed)",
    "output directory `.cline/docs/architecture/maps/` exists or is creatable",
  ],
  "input_schema": {
    "scope": {
      "type": "enum",
      "values": ["full-system", "delta-diff", "module-subgraph"],
      "required": true,
      "description": "full-system = whole workspace IR; delta-diff = before/after snapshots around a git ref; module-subgraph = bounded import-graph region (e.g. a single feature folder).",
    },
    "git_ref_before": {
      "type": "string",
      "format": "git-ref",
      "required_when": "scope == 'delta-diff'",
      "description": "Baseline commit / branch / tag for the Before snapshot.",
    },
    "git_ref_after": {
      "type": "string",
      "format": "git-ref",
      "required_when": "scope == 'delta-diff'",
      "description": "Comparison commit / branch / tag for the After snapshot.",
    },
    "module_root": {
      "type": "string",
      "format": "posix-path",
      "required_when": "scope == 'module-subgraph'",
      "description": "Repo-relative POSIX path whose import-graph closure forms the subgraph.",
    },
    "out_dir": {
      "type": "string",
      "default": ".cline/docs/architecture/maps/",
      "description": "Output directory for rendered interactive maps.",
    },
    "format": {
      "type": "enum",
      "values": ["html", "svg"],
      "default": "html",
      "description": "Archify output format. HTML is interactive; SVG is static.",
    },
  },
}
```

---

## 3. EXECUTION STEPS

### Step 1 — Mount Verification

Before invoking any compiler, run a `codebase_search` (per `.clinerules` §1.2
3-Step Search Execution Sequence) to confirm the target scope is alive in the
active route tree. Reject the invocation if:

- `scope == 'module-subgraph'` and `module_root` has zero importers;
- `scope == 'delta-diff'` and `git_ref_before` / `git_ref_after` resolve to the
  same SHA;
- `scope == 'full-system'` and the workspace import graph is empty (signals a
  broken TS / path-alias configuration).

Emit `🔧 Loading skill: archify-visualizer (v1.0.0)` on success.

### Step 2 — AST & Graph Extraction

Parse the workspace import graph (TS/TSX via `ts-morph` or equivalent AST
walker) and emit an Archify Intermediate Representation (IR) JSON document.
The IR MUST encode:

- nodes (one per source file) with `path`, `kind`, and `tenant_scope` (where
  applicable — see Lesson P3 multi-tenant isolation);
- edges (one per import statement) with `source`, `target`, and `kind`
  (`static`, `dynamic`, `type-only`);
- layout hints (folder grouping, route-segment clustering).

Write the IR to a scratchpad file under `.cline/scratchpad/staging/` and apply
the Lesson C74 1-session / 24-hour Max-Age TTL.

### Step 3 — Archify Compiler Invocation

Run `npx archify compile --ir <staging-path> --out <out_dir> --format <format>`
to produce deterministic HTML / SVG interactive visual maps. Capture stdout /
stderr; non-zero exit codes HALT the skill and emit a Circuit Breaker Brief
(see `.clinerules` §2).

### Step 4 — Delta Snapshot Comparison

When `scope == 'delta-diff'`, run Steps 2 and 3 twice — once against
`git_ref_before` (Baseline snapshot) and once against `git_ref_after` (After
snapshot) — then invoke `npx archify diff --before <baseline.html> --after
<after.html> --out <out_dir>/delta.html`. The delta artefact MUST highlight
added nodes (green), removed nodes (red), and changed edges (amber).

### Step 5 — Artifact Publishing

Persist rendered artefacts under `.cline/docs/architecture/maps/` and append
a single row to the matching `.clinerules` page-tree entry under
`.cline/docs/tree/`. Cleanup the scratchpad directory per the Anti-Residue Law
(Lesson C74).

Emit `🔧 Skill complete: archify-visualizer (tokens used: ~N)` on success.

---

## 4. ANTI-RATIONALIZATION TABLE

| #   | Tempting rationalization                                                                    | Counter-evidence required                                                                 |
| --- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | "The IR is obvious — I'll just hand-draw a Mermaid diagram from memory."                    | Mermaid-from-memory is non-deterministic. The IR is the source of truth. Run Step 2.      |
| 2   | "Skip the compiler — just emit JSON and call it a day."                                     | IR JSON is not a rendered artefact. The skill's contract is an interactive map.           |
| 3   | "delta-diff is overkill — I'll show full-system before and full-system after side-by-side." | Full-system side-by-side obscures churn. The Archify `diff` subcommand is mandatory.      |
| 4   | "Skip Mount Verification — I already know the route tree."                                  | `.clinerules` §1.2 binds discovery to `codebase_search`. Manual recall is forbidden.      |
| 5   | "The output is just an SVG — push it to a public CDN so it's linkable in Slack."            | Sales data may contain PII / VAT numbers / SARS reference data. Local-only publishing.    |
| 6   | "delta-diff against `HEAD` vs `HEAD~1` is fine without verifying the SHAs resolve."         | Unverified SHAs produce empty diffs. Step 1 requires `git rev-parse` success.             |
| 7   | "module-subgraph can be inferred from the largest folder under `src/`."                     | Largest folder ≠ module boundary. Operator MUST supply `module_root` explicitly.          |
| 8   | "I'll bypass `npx archify` and reuse CodeSentry's Mermaid renderer — same shape, right?"    | CodeSentry renders topology, not topology-with-tenant-scope. Distinct contract.           |
| 9   | "The HTML map is too large to commit — I'll `.gitignore` it and only keep the IR."          | IR without render cannot be diffed visually. Commit both per Lesson C74 zero-residue law. |
| 10  | "Output schema says `report`, so I'll just emit a Markdown summary of the map."             | `output_schema: report` means a rendered HTML/SVG artefact, not a Markdown summary.       |

---

## 5. EXIT CRITERIA (Boolean Checklist)

The skill is **complete** only when **every** assertion below evaluates to
`true`:

- [ ] `invocation_method == 'explicit-user-command'` (no model-side heuristic
      auto-fire).
- [ ] Mount Verification (Step 1) emitted `🔧 Loading skill: archify-visualizer
  (v1.0.0)`.
- [ ] Intermediate Representation JSON written to
      `.cline/scratchpad/staging/archify-<scope>-<sha>.ir.json`.
- [ ] `npx archify compile` exited with status `0`; rendered HTML / SVG
      produced.
- [ ] For `delta-diff` scope, `npx archify diff` exited with status `0`; the
      Before / Delta / After trio is present in `out_dir`.
- [ ] All artefacts written under `.cline/docs/architecture/maps/` (NOT under
      `public/` — local-only).
- [ ] `.clinerules` page-tree entries whose jurisdiction covers the rendered
      scope carry a current `Last Updated: 2026-09-15` stamp.
- [ ] Scratchpad staging directory is empty post-publish (Anti-Residue Law).
- [ ] `🔧 Skill complete: archify-visualizer (tokens used: ~N)` emitted before
      returning control.

---

## 6. BOUNDARIES (MUST NOT)

- MUST NOT auto-invoke from model-side heuristics
  (`disable_model_invocation: true`).
- MUST NOT publish rendered maps to any public CDN / external host.
- MUST NOT hand-draw topologies; AST extraction is mandatory.
- MUST NOT bypass `npx archify` and substitute CodeSentry's Mermaid renderer.
- MUST NOT skip `codebase_search` Mount Verification, even when the target
  scope is small.
- MUST NOT commit PII / SARS reference data into the rendered artefact;
  consult Lesson P3 before publishing tenant-scoped modules.

---

**Catalogue Path:** `.cline/skills/catalog/archify-visualizer/SKILL.md`
**Co-stewards:** Rules Gem (CodeSentry) + 08-docs-ai (Topology Cartographer)
