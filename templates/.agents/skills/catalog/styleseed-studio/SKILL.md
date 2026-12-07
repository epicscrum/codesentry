@zgem-skill: styleseed-studio
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + 03-design-ai
Persona: design
Jurisdiction: src/components/**/\*.{ts,tsx}, src/app/**/\*.tsx, docs/DESIGN.md, docs/STYLE_BLUEPRINT.md
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: user-command
Token Budget: 5.5% of session quota
Vault Link: n/a

---

# 🎨 styleseed-studio — StyleSeed Skin Manager & Visual Layout Generator

> **Target Persona:** `03-design-ai` (Visual Architect — skin curator /
> layout generator)
> **Authority:** `docs/DESIGN.md` + `docs/STYLE_BLUEPRINT.md` (StyleSeed
> canon) + Design Gem Geometric Fidelity laws + Material 3 / Shadcn
> skin taxonomies.
> **Status:** Active — Tier 2 **user-invoked** gap skill.
> **Invariants:** `auto_invoke: false`, `disable_model_invocation: true`,
> `trigger_protocol: "user-command"`.

---

## 1. HEADER METADATA

| Field                      | Value                                                     |
| -------------------------- | --------------------------------------------------------- |
| `skill_id`                 | `styleseed-studio`                                        |
| `name`                     | StyleSeed Studio — Skin Manager & Visual Layout Generator |
| `version`                  | `1.0.0`                                                   |
| `target_persona`           | `03-design-ai` (Design AI — skin curator)                 |
| `tier`                     | `core`                                                    |
| `auto_invoke`              | `false` (NEVER loaded automatically)                      |
| `disable_model_invocation` | `true` (reachable only via explicit user command)         |
| `trigger_protocol`         | `user-command` (e.g. `@skill:styleseed-studio`)           |
| `domain`                   | `design`                                                  |
| `owner`                    | Rules Gem (CodeSentry) — 03-design-ai co-steward          |
| `status`                   | `active`                                                  |
| `last_updated`             | `2026-09-14`                                              |
| `token_budget_pct`         | `5.5`                                                     |
| `manifest_path`            | `.cline/skills/catalog/styleseed-studio/SKILL.md`         |

### 1.1 Trigger Keywords

`styleseed studio`, `skin manager`, `skin catalogue`, `theme builder`,
`palette generator`, `design tokens generator`, `token generator`,
`layout generator`, `visual layout`, `skin switcher`, `dark mode tokens`,
`theme switcher`, `design system generator`, `component skin`,
`@skill:styleseed-studio`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "invocation_method == 'explicit-user-command' (i.e. `@skill:styleseed-studio` typed by operator)",
    "target_persona == '03-design-ai'",
    "task.touches_surface in ['design-token', 'theme', 'skin', 'layout-template', 'palette']",
    "docs/DESIGN.md exists and has Last Updated header ≤ 90 days old",
    "docs/STYLE_BLUEPRINT.md exists (StyleSeed canon anchor)",
    "session.token_usage_pct < 14.5 (leaving headroom for the 20% circuit breaker)",
  ],
  "input_schema": {
    "operation": "enum['create-skin', 'edit-skin', 'generate-layout', 'preview-skin', 'diff-skins', 'export-skin']",
    "skin_name": "string? (kebab-case; required for create-skin / edit-skin / preview-skin / diff-skins / export-skin)",
    "skin_inputs": {
      "brand_color": "string? (HSL tuple, e.g. '221 83% 53%')",
      "accent_color": "string? (HSL tuple)",
      "neutral_palette": "string[]? (HSL tuples, slate / gray / zinc — 5–11 stops)",
      "typography": "string[]? (font stack names registered in tailwind.config.ts)",
      "border_radius_token": "string? (e.g. '0.5rem' / 'sovereign')",
    },
    "layout_target": {
      "route_or_component": "string? (POSIX path under src/app/** or src/components/**)",
      "viewports": "integer[] (default [375, 768, 1280, 1920])",
      "density": "enum['compact', 'comfortable', 'spacious']",
    },
    "preview_format": "enum['html', 'tsx', 'json-tokens-only']",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'playwright-report']",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: styleseed-studio precondition not met — <reason>`. The
`disable_model_invocation: true` invariant MUST be enforced by the runtime
loader.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                             | ✅ Directive                                                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| "Just slap on `bg-blue-500` — designers can fix later."         | Hex Ban Law (Design Gem §1). Skill mandates semantic token registration in `docs/DESIGN.md`. |
| "It's a one-off dark theme — skip the canon."                   | Dark themes ARE skins. Skill mandates full registration + 4px grid fidelity.                 |
| "I'll write raw `rgb()` in the skin file for clarity."          | Tokens only. Skill refuses to emit non-token literals.                                       |
| "Auto-generate a new skin on every commit."                     | Forbidden — `auto_invoke: false`. Skill is operator-driven. Use the Design Gem ADR pipeline. |
| "The skill is core so it must apply."                           | Manual §6 + Tier 2 invariants: core tier ≠ auto-load. `disable_model_invocation: true`.      |
| "I'll model the skin from a screenshot — close enough."         | Pixel-screenshots are an input, not the canon. Skill pulls tokens from `docs/DESIGN.md`.     |
| "Generated layout will land in a sandbox — no review needed."   | Generated artifacts MUST land in `.cline/scratchpad/styleseed-studio/` first, then reviewed. |
| "Disable model invocation is overkill — it's just a generator." | Skill emits Tailwind/TSX that influences production UI. Invariant exists to prevent drift.   |
| "We'll roll our own token format — it's simpler."               | Token format follows `docs/DESIGN.md` schema. Skill refuses divergent output.                |
| "I can guess the sovereign radii from memory."                  | Skill pulls them from `docs/STYLE_BLUEPRINT.md` canon; never invents.                        |

---

## 4. EXECUTION STEPS

### Step 1 — Mount Verification (`.clinerules` §5 C74)

Run `git --no-pager grep -nE "<target_file>" src/` to verify any target
component or route exists in the live tree.

### Step 2 — StyleSeed Canon Read

1. Parse `docs/DESIGN.md` → resolve the active token catalogue (colours,
   typography, spacing, radii, shadows).
2. Parse `docs/STYLE_BLUEPRINT.md` → resolve sovereign aliases (`rounded-
sovereign`, sovereign card patterns, atomic radii rules).
3. If either file is stale (>90 days), emit a **soft warning** but allow
   proceed — halt is reserved for missing files (preconditions §2).

### Step 3 — Operation Branch

Branch on `input.operation`:

#### `create-skin` / `edit-skin`

1. Resolve `skin_inputs` → HSL tuple space.
2. Map every input to a semantic token (e.g. `brand_color` → `--primary`).
3. Generate `src/styles/skins/<skin_name>.css` + `<skin_name>.tokens.ts`
   using canonical token names only — zero hex / rgb literals.
4. Register the skin in `docs/DESIGN.md` `## Skins` table + `tailwind.config.ts`
   `safelist`.

#### `generate-layout`

1. Resolve `layout_target` component or route.
2. Apply 4px grid + atomic radius nesting + sibling box law.
3. Emit a `.staging.tsx` draft under `.cline/scratchpad/styleseed-studio/`
   (max-age TTL: 24h per `.clinerules` §5).

#### `preview-skin`

1. Generate a Playwright HTML preview harness at
   `src/tests/preview/<skin_name>.preview.html`.
2. Capture screenshots at the requested `viewports`.
3. Persist to `report_destination`.

#### `diff-skins`

1. Compare token catalogues of two skins via `git --no-pager diff` +
   `pixelmatch` visual diff.
2. Emit a unified diff artefact + visual diff PNGs.

#### `export-skin`

1. Emit a portable bundle (`<skin_name>.skin.zip`) containing:
   - `<skin_name>.tokens.ts` (TypeScript)
   - `<skin_name>.css` (CSS custom properties)
   - `<skin_name>.json` (machine-readable for downstream tooling)

### Step 4 — Atomic Failure Ledger

All deviations (token miss, sovereignty violation, raw literal, sovereign
radius drift) appended to a single in-memory ledger. No silent passes.

### Step 5 — Emit Telemetry

- On load: `🔧 Loading skill: styleseed-studio 1.0.0 (Tier 2 — user-invoked)`
- On complete: `🔧 Skill complete: styleseed-studio (~N tokens)`

### Step 6 — Clean Scratchpad

Per `.clinerules` §5 Max-Age TTL Policy, scratchpad artefacts older than
24h MUST be `git rm`-ed before the next session.

---

## 5. EXIT Criteria

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Invocation method is explicit-user-command (Step 0 invariant).
- [ ] StyleSeed canon read fresh (Step 2).
- [ ] Generated skin / layout contains **zero** raw hex / rgb / hsl
      literals (operation-dependent check).
- [ ] Every generated spacing / sizing snaps to a 4px-grid token (Step 3).
- [ ] Generated skin registered in `docs/DESIGN.md` + `tailwind.config.ts`
      for `create-skin` / `edit-skin` (Step 3).
- [ ] Generated layout respects sovereign card + atomic radius nesting
      for `generate-layout` (Step 3).
- [ ] Preview screenshots captured at every requested viewport (Step 3 —
      `preview-skin`).
- [ ] Diff artefact + visual diff PNGs emitted for `diff-skins` (Step 3).
- [ ] Export bundle is portable + machine-readable for `export-skin`
      (Step 3).
- [ ] Failure ledger emitted in full to `report_destination` (Step 4).
- [ ] Scratchpad TTL policy observed (Step 6).
- [ ] Total skill-chain token projection remains under 20% circuit breaker
      (Step 5).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** per
`.clinerules` §2 listing the failed criterion, the offending file path, and
the recommended remediation.

---

## 6. INVARIANTS — NEVER VIOLATED

1. `auto_invoke: false` — ZGem MUST refuse to load this skill from any
   heuristic (trigger-keyword match, codebase-evidence, etc.).
2. `disable_model_invocation: true` — ZGem MUST NOT auto-suggest this skill
   in chat output unless the operator has explicitly requested it.
3. `trigger_protocol: "user-command"` — the ONLY valid invocation is an
   operator-typed `@skill:styleseed-studio` directive.

Violating any invariant emits `🔧 Skill invariant violation:
 styleseed-studio — auto_invoke must remain false` and HALT per 20%
Circuit Breaker.

---

## 7. SCRATCHPAD DISCIPLINE

All generated layouts and drafts MUST land in `.cline/scratchpad/styleseed-
studio/` and MUST carry a 24h Max-Age TTL. Per `.clinerules` §5, staging
files older than 24h trigger the Circuit Breaker Brief. ZGem MUST verify
the scratchpad dir is empty before each `attempt_completion`.

---

## 8. RELATED PERSONA CONTRACT

This skill is co-stewarded by [`03-design-ai`](../../../03-design-ai.md). It
may be co-loaded with `styleseed-validator` (overlap on skin compliance)
and `frontend-a11y` (overlap on landmark semantics) but the aggregate
token budget MUST stay under 20%.

---
