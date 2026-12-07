@zgem-skill: styleseed-engine
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + 03-design-ai
Persona: design
Jurisdiction: src/components/**/\*.{ts,tsx}, src/app/**/\*.tsx, docs/DESIGN.md, docs/STYLE_BLUEPRINT.md, tailwind.config.ts
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: codebase-evidence
Token Budget: 6.0% of session quota
Vault Link: n/a

---

# 🌱 styleseed-engine — Core StyleSeed Design System Tokens & Layout Tethers

> **Target Persona:** `03-design-ai` (Design AI / Visual Architect)
> **Authority:** `docs/DESIGN.md` + `docs/STYLE_BLUEPRINT.md` (StyleSeed
> canon) + Design Gem Geometric Fidelity + Tailwind token semantics +
> Material 3 spacing scale cross-reference.
> **Status:** Active — Tier 3 ** persona-anchor + codebase-evidence**
> gap skill.
> **Anchor:** Loaded at session boot for `03-design-ai` (auto-invoke) AND on
> codebase-evidence match (component / page / token edit). Sets the
> sovereign boundaries for the entire design chain.

---

## 1. HEADER METADATA

| Field              | Value                                                                   |
| ------------------ | ----------------------------------------------------------------------- |
| `skill_id`         | `styleseed-engine`                                                      |
| `name`             | StyleSeed Engine — Core Tokens & Layout Tethers                         |
| `version`          | `1.0.0`                                                                 |
| `target_persona`   | `03-design-ai` (persona-anchor + codebase-evidence trigger)             |
| `tier`             | `core`                                                                  |
| `auto_invoke`      | `true` (loaded at session boot for 03-design-ai persona)                |
| `trigger_protocol` | `codebase-evidence` (primary) — fires on component / page / token edits |
| `domain`           | `design`                                                                |
| `owner`            | Rules Gem (CodeSentry) — 03-design-ai primary anchor                    |
| `status`           | `active`                                                                |
| `last_updated`     | `2026-09-14`                                                            |
| `token_budget_pct` | `6.0`                                                                   |
| `manifest_path`    | `.cline/skills/catalog/styleseed-engine/SKILL.md`                       |

### 1.1 Trigger Keywords

`styleseed engine`, `design engine`, `core tokens`, `design tokens`,
`token tether`, `layout tether`, `sovereign radius`, `sovereign card`,
`token canon`, `token authority`, `design.md`, `style-blueprint`,
`tailwind tokens`, `design system`, `style sovereign`,
`@skill:styleseed-engine`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "active_persona in ['03-design-ai', '02-code-ai' (when editing components)]",
    "task.touches_surface in ['component', 'page', 'tailwind-config', 'design-token', 'style-blueprint']",
    "auto_invoke == true (Tier 3 persona-anchor for 03-design-ai)",
    "docs/DESIGN.md exists with Last Updated header ≤ 90 days old",
    "docs/STYLE_BLUEPRINT.md exists (StyleSeed canon anchor)",
    "session.token_usage_pct < 14 (leaving headroom for the 20% circuit breaker)",
  ],
  "input_schema": {
    "target_files": "string[] (POSIX paths under src/components/**, src/app/**, tailwind.config.ts)",
    "operation": "enum['token-resolve', 'token-validate', 'layout-tether', 'sovereign-radius', 'token-evolve', 'full-engine']",
    "design_md_snapshot": "string? (POSIX path; defaults to docs/DESIGN.md)",
    "style_blueprint_snapshot": "string? (POSIX path; defaults to docs/STYLE_BLUEPRINT.md)",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'playwright-report']",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: styleseed-engine precondition not met — <reason>`.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                                                | ✅ Directive                                                                                 |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| "It's just a color tweak — no token resolve needed."                               | Color tweak = token drift. Skill mandates resolve + register in `docs/DESIGN.md`.            |
| "Sovereign radius is just a fancy name — `rounded-2xl` is fine."                   | Sovereign radius is the tethers' contract. Refuse; flag in ledger.                           |
| "The component is one-off — skip the canon."                                       | Every component inherits the canon. Skill enforces resolve-or-refuse.                        |
| "Auto-invoke the engine on every commit."                                          | Forbidden — `auto_invoke` is persona-anchored to `03-design-ai`, not generic.                |
| "We don't have a StyleSeed canon yet."                                             | Then the engine authors the canon stub + ADR. Refuse to operate without canon.               |
| "Tailwind arbitrary values are acceptable exceptions."                             | Exceptions require justification comment in source. Skill flags silent exceptions.           |
| "The skill is core so it must apply."                                              | Persona-anchor means auto-load applies ONLY to `03-design-ai`. Other personas need explicit. |
| "Layout tethers are over-engineering."                                             | Tethers prevent sovereign-radius drift. Skill is the SOLE authority for radius nesting.      |
| "I'll register the token in `styles.ts` only — `docs/DESIGN.md` is documentation." | Token canon lives in `docs/DESIGN.md`. `styles.ts` is the consumer, not the source.          |
| "Engine budget is 6% — plenty for a deep dive."                                    | Aggregate chain cap is 20%. Engine anchors; child skills (`styleseed-validator`,             |
|                                                                                    | `styleseed-studio`) MUST keep their totals under the cap.                                    |

---

## 4. EXECUTION STEPS

### Step 1 — Persona-Anchor Validation

Verify `active_persona in ['03-design-ai', '02-code-ai']`. If `02-code-ai`
is active, the engine fires only on explicit codebase-evidence match
(component edit), NOT auto-load.

### Step 2 — Canon Read (Source of Truth)

1. Parse `docs/DESIGN.md` → resolve the active token catalogue (colours,
   typography, spacing, radii, shadows, motion).
2. Parse `docs/STYLE_BLUEPRINT.md` → resolve sovereign aliases
   (`rounded-sovereign`, sovereign card patterns, atomic radii rules).
3. If either file is stale (>90 days), emit a **soft warning** but allow
   proceed — halt is reserved for missing files (preconditions §2).

### Step 3 — Operation Branch

Branch on `input.operation`:

#### `token-resolve`

For every token name referenced in `target_files`, resolve to its canonical
definition in `docs/DESIGN.md`. Surface unresolved tokens into the ledger.

#### `token-validate`

For every definition in `docs/DESIGN.md`, validate that:

1. Zero raw hex / rgb / hsl literals leak into source.
2. Every token has a documented semantic purpose.
3. Every token maps to a Tailwind class or `styles.ts` constant.

#### `layout-tether`

1. Apply 4px grid geometric fidelity (`p-1`, `p-4`, etc.).
2. Apply Structural Sibling box law (`max-w-4xl mx-auto`).
3. Apply atomic radius nesting (`rounded-md` inside `rounded-sovereign`).
4. Apply mobile-first responsive transitions (`flex-col md:flex-row`).

#### `sovereign-radius`

1. Audit every component's radius claim against `docs/STYLE_BLUEPRINT.md`.
2. Refuse any deviation without ADR.
3. Generate the ADR stub for the deviation if requested.

#### `token-evolve`

1. Diff the proposed token set against the current canon.
2. Generate the ADR stub for evolution.
3. Persist evolution to `docs/DESIGN.md` only after operator review.

#### `full-engine`

Run `token-resolve` + `token-validate` + `layout-tether` + `sovereign-radius`
sequentially. Aggregate findings into the ledger.

### Step 4 — Atomic Failure Ledger

All deviations appended to a single in-memory ledger; final summary hook
emits the entire ledger. **No short-circuiting mid-pipeline.**

### Step 5 — Emit Telemetry

- On load: `🔧 Loading skill: styleseed-engine 1.0.0 (Tier 3 — persona-anchor, auto_invoke=true)`
- On complete: `🔧 Skill complete: styleseed-engine (~N tokens)`

### Step 6 — Tether Broadcast

The engine, being a Tier 3 anchor, signals downstream skills (`styleseed-
validator`, `styleseed-studio`, `frontend-a11y`) that the canon is fresh.
This is a runtime broadcast on the active skill chain — not a network call.

---

## 5. EXIT Criteria

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Persona-anchor match confirmed (Step 1).
- [ ] StyleSeed canon read fresh (Step 2).
- [ ] Operation branch executed; zero unresolved tokens / deviations
      (Step 3).
- [ ] Failure ledger emitted in full to `report_destination` (Step 4).
- [ ] Tether broadcast emitted to downstream skills (Step 6).
- [ ] Total skill-chain token projection remains under 20% circuit breaker
      (Step 5).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** per
`.clinerules` §2 listing the failed criterion, the offending file path, and
the recommended remediation.

---

## 6. INVARIANTS — NEVER VIOLATED

1. `auto_invoke: true` for `03-design-ai` persona — ZGem MUST load this
   skill at session boot whenever the persona is Design AI.
2. `auto_invoke: false` for all other personas — ZGem MUST refuse auto-load
   for non-design personas.
3. `trigger_protocol: "codebase-evidence"` — `02-code-ai` (and others) may
   trigger via component-edit evidence, never via heuristic alone.
4. **Engine authority:** This skill is the SINGLE source of truth for the
   StyleSeed canon. Downstream skills MUST defer to its findings.

Violating any invariant emits `🔧 Skill invariant violation:
 styleseed-engine — anchor mismatch` and HALT per 20% Circuit Breaker.

---

## 7. RELATED PERSONA CONTRACT

This skill is the **Tier 3 anchor** for the Design AI persona. Downstream
skills in the design chain (`styleseed-validator`, `styleseed-studio`,
`frontend-a11y`) MUST load AFTER this engine's tether broadcast and MUST
inherit the canon resolved by the engine. Aggregate token budget for the
design chain MUST stay under 20%.

---
