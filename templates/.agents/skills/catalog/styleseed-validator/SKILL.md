@zgem-skill: styleseed-validator
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + Design Gem (03-design-ai)
Persona: design
Jurisdiction: src/components/**/\*.{ts,tsx}, src/app/**/\*.tsx, docs/DESIGN.md, docs/STYLE_BLUEPRINT.md
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: codebase-evidence
Token Budget: 4.5% of session quota
Vault Link: n/a

---

# 🎨 styleseed-validator — StyleSeed UI Verification & Skin Compliance

> **Target Persona:** `03-design-ai` (The Design AI / Visual Architect)
> **Authority:** `docs/DESIGN.md` + `docs/STYLE_BLUEPRINT.md` (StyleSeed
> canon) + Design Gem Geometric Fidelity laws (4px grid, Token Sovereignty).
> **Status:** Active — Tier 1 gap skill, `auto_invoke: true`.

---

## 1. HEADER METADATA

| Field              | Value                                                      |
| ------------------ | ---------------------------------------------------------- |
| `skill_id`         | `styleseed-validator`                                      |
| `name`             | StyleSeed Validator — UI Verification & Skin Compliance    |
| `version`          | `1.0.0`                                                    |
| `target_persona`   | `03-design-ai` (Design AI / Visual Architect)              |
| `tier`             | `core`                                                     |
| `auto_invoke`      | `true` (loaded at session boot — Tier 1 gap skill)         |
| `trigger_protocol` | `codebase-evidence` (plus `trigger-phrase-match` fallback) |
| `domain`           | `design`                                                   |
| `owner`            | Rules Gem (CodeSentry) — Design Gem primary                |
| `status`           | `active`                                                   |
| `last_updated`     | `2026-09-14`                                               |
| `token_budget_pct` | `4.5`                                                      |
| `manifest_path`    | `.cline/skills/catalog/styleseed-validator/SKILL.md`       |

### 1.1 Trigger Keywords

`styleseed`, `skin compliance`, `design tokens`, `token sovereignty`,
`hex ban`, `4px grid`, `geometric fidelity`, `tailwind tokens`, `design.md`,
`style-blueprint`, `spacing`, `sizing`, `color`, `typography`, `visual review`,
`responsive layout`, `mobile-first`, `breakpoint`, `style drift`,
`palette purge`, `design audit`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "target_persona == '03-design-ai' OR task_keyword ∈ trigger_keywords[]",
    "task.touches_surface in ['component', 'page', 'style-blueprint', 'design-token', 'tailwind-class']",
    "docs/DESIGN.md exists and has Last Updated header ≤ 90 days old",
    "session.token_usage_pct < 15.5 (leaving headroom for the 20% circuit breaker)",
  ],
  "input_schema": {
    "target_files": "string[] (POSIX repo-relative paths under src/components/** or src/app/**)",
    "audit_axes": "enum['token-sovereignty', '4px-grid', 'sovereign-card', 'atomic-radius', 'mobile-first', 'full-style-seed']",
    "diff_basis": "string? (commit SHA, branch, or 'working-tree')",
    "snapshot_dir": "string? (Playwright screenshot output directory)",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'playwright-report']",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: styleseed-validator precondition not met — <reason>`.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                                   | ✅ Directive                                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| "It's `text-[#333]` — designer requested this one-off hex."           | Hex Ban Law (Design Gem §1) is absolute. Refactor to semantic token; refuse load to "fix later". |
| "It's `p-[13px]` — closer to the design intent than p-3 or p-4."      | 4px Grid Law (Design Gem §1) forbids arbitrary spacing. Snap to nearest token; flag in ledger.   |
| "The mobile-first variant is the desktop one flipped — close enough." | Responsive transition must be a deliberate `flex-col md:flex-row` or grid equivalent. Refuse.    |
| "I'll add the token in `styles.ts` later."                            | Add it BEFORE the component lands. Refuse to validate against a placeholder token.               |
| "It's the inner button radius — outer Sovereign radius is fine."      | Atomic Radius Law: inner must nest cleanly. Verify in the rendered DOM, not the source.          |
| "We don't have a Playwright snapshot baseline yet."                   | Then the visual diff cannot run. Skill refuses; emit a one-time setup task list.                 |
| "The skill is core so it must apply."                                 | Manual §6 forbids auto-loading by tier alone. Trigger keyword match required first.              |
| "Tailwind arbitrary values let designers ship fast."                  | Arbitrary values are an exception, not a default. Skill requires a justification comment.        |
| "I'll fix the drift in the next sprint."                              | Drift compounds. Skill refuses silent drift; every finding is logged NOW.                        |

---

## 4. EXECUTION STEPS

### Step 1 — Mount Verification (`.clinerules` §5 C74)

Run `git --no-pager grep -nE "<target_file>" src/` to verify every component
file is imported by a live route. Orphan components pause per Pause &
Confer Protocol.

### Step 2 — Token Sovereignty Sweep (Hex Ban)

For every JSX/TSX in `target_files`:

1. Scan for raw hex literals (`#[0-9a-fA-F]{3,8}\b`), `rgb(`, `hsl(`, `text-[#…]`,
   `bg-[#…]`.
2. Replace-or-flag each finding against `docs/DESIGN.md` token catalogue.
3. Confirm zero raw colour tokens survive in committed source.

### Step 3 — 4px Grid Geometric Fidelity

1. Scan for arbitrary spacing/sizing (`p-[…]`, `m-[…]`, `w-[…]` with non-token values).
2. Confirm every spacing class snaps to a Tailwind token (`p-1` through `p-12`,
   or sovereign aliases).
3. Flag every deviation with the nearest snap target.

### Step 4 — Structural Sibling Box Law

1. `<header>` / `<footer>` containers must be `max-w-4xl mx-auto` (or documented
   sovereign equivalent).
2. Decouple from outer viewport (`w-screen` on inner card → refuse).

### Step 5 — Atomic Radius Nesting

1. Inner button / input / chip radii (`rounded-md`, `rounded-lg`) MUST nest
   cleanly inside outer Sovereign card radius (`rounded-sovereign`).
2. Verify in the rendered DOM via Playwright `getBoundingClientRect()` diff.

### Step 6 — Mobile-First Responsive Transition

1. Confirm every layout component carries a deliberate breakpoint (`md:`,
   `lg:`).
2. Flag `hidden md:block` without a corresponding mobile equivalent (orphan
   viewport).

### Step 7 — Visual Snapshot Diff (Playwright)

1. For each `target_file`, capture a Playwright screenshot at viewport
   widths `[375, 768, 1280, 1920]`.
2. Diff against the baseline in `snapshot_dir`.
3. New drift above threshold (`pixelmatch` 0.1%) → atomic failure ledger entry.

### Step 8 — Atomic Failure Ledger

All findings appended to a single in-memory ledger; final summary hook emits
the entire ledger. **No short-circuiting mid-pipeline.**

### Step 9 — Emit Telemetry

- On load: `🔧 Loading skill: styleseed-validator 1.0.0`
- On complete: `🔧 Skill complete: styleseed-validator (~N tokens)`

---

## 5. EXIT CRITERIA

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Every `target_file` has a verified live importer (Step 1).
- [ ] Zero raw hex / `rgb()` / `hsl()` literals survive in committed source
      (Step 2).
- [ ] Every spacing/sizing snaps to a 4px-grid token (Step 3).
- [ ] All `<header>` / `<footer>` containers satisfy the Sibling Box Law
      (Step 4).
- [ ] Atomic radius nesting verified in rendered DOM at all four viewports
      (Step 5).
- [ ] Every layout component carries a deliberate responsive breakpoint
      (Step 6).
- [ ] Playwright visual snapshot diff ≤ 0.1% per viewport (Step 7).
- [ ] Failure ledger emitted in full to `report_destination` (Step 8).
- [ ] Total skill-chain token projection remains under 20% circuit breaker
      cap (Step 9).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** per
`.clinerules` §2 listing the failed criterion, the offending component
paths, and the recommended remediation.

---

## 6. STYLE SEED CANON LINKS

```jsonc
{
  "canonical_sources": [
    "docs/DESIGN.md (current design tokens)",
    "docs/STYLE_BLUEPRINT.md (full StyleSeed specification)",
    ".cline/03-design-ai.md (Design Gem persona brief)",
    ".cline/lessons/vault/D[NN]-*.md (Design domain micro-lessons, lazy-fetched)",
  ],
}
```

---

## 7. RELATED PERSONA CONTRACT

This skill is **always** loaded under the jurisdiction of
[`.cline/03-design-ai.md`](../../../03-design-ai.md). It may be co-loaded with
`code-review` (overlap on Standards axis) but the aggregate token budget MUST
stay under 20%.

---
