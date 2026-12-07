@zgem-skill: frontend-a11y
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + 03-design-ai
Persona: design
Jurisdiction: src/components/**/\*.{ts,tsx}, src/app/**/\*.tsx, public/\*\*
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: user-command
Token Budget: 4.5% of session quota
Vault Link: n/a

---

# ♿ frontend-a11y — WCAG 2.1 AA Accessibility Audit

> **Target Persona:** `03-design-ai` (Visual Architect / accessibility
> steward)
> **Authority:** W3C Web Content Accessibility Guidelines (WCAG) 2.1 Level AA
> success criteria + WAI-ARIA Authoring Practices + axe-core rule set.
> **Status:** Active — Tier 2 **user-invoked** gap skill.
> **Invariants:** `auto_invoke: false`, `disable_model_invocation: true`,
> `trigger_protocol: "user-command"`.

---

## 1. HEADER METADATA

| Field                      | Value                                                        |
| -------------------------- | ------------------------------------------------------------ |
| `skill_id`                 | `frontend-a11y`                                              |
| `name`                     | Frontend Accessibility — WCAG 2.1 AA Audit                   |
| `version`                  | `1.0.0`                                                      |
| `target_persona`           | `03-design-ai` (Design AI / Visual Architect + a11y steward) |
| `tier`                     | `core`                                                       |
| `auto_invoke`              | `false` (NEVER loaded automatically)                         |
| `disable_model_invocation` | `true` (reachable only via explicit user command)            |
| `trigger_protocol`         | `user-command` (e.g. `@skill:frontend-a11y`)                 |
| `domain`                   | `design`                                                     |
| `owner`                    | Rules Gem (CodeSentry) — 03-design-ai co-steward             |
| `status`                   | `active`                                                     |
| `last_updated`             | `2026-09-14`                                                 |
| `token_budget_pct`         | `4.5`                                                        |
| `manifest_path`            | `.cline/skills/catalog/frontend-a11y/SKILL.md`               |

### 1.1 Trigger Keywords

`a11y`, `accessibility`, `wcag`, `wcag 2.1`, `wcag aa`, `aria`, `wai-aria`,
`axe`, `axe-core`, `screen reader`, `keyboard nav`, `focus order`,
`color contrast`, `alt text`, `semantic html`, `landmark roles`,
`@skill:frontend-a11y`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "invocation_method == 'explicit-user-command' (i.e. `@skill:frontend-a11y` typed by operator)",
    "target_persona in ['03-design-ai', '02-code-ai']",
    "task.touches_surface in ['component', 'page', 'form', 'modal', 'navigation', 'landmark']",
    "session.token_usage_pct < 15.5 (leaving headroom for the 20% circuit breaker)",
    "auto_invoke == false must be enforced at runtime; disable_model_invocation == true must gate model-side suggestions",
  ],
  "input_schema": {
    "target_files": "string[] (POSIX paths under src/components/** or src/app/**)",
    "audit_axes": "enum['perceivable', 'operable', 'understandable', 'robust', 'full-wcag-aa']",
    "assistive_tech": "enum['screen-reader-nvda', 'screen-reader-voiceover', 'keyboard-only', 'all-common']",
    "diff_basis": "string? (commit SHA, branch, or 'working-tree')",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'playwright-report']",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: frontend-a11y precondition not met — <reason>`. The
`disable_model_invocation: true` invariant MUST be enforced by the runtime
loader — non-explicit invocations result in refusal + halt.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                    | ✅ Directive                                                                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| "It's just a `<div>` — semantic HTML doesn't matter."  | Every landmark MUST use semantic HTML or ARIA role. Skill enforces per WCAG 1.3.1.           |
| "Color contrast is fine in the design tool."           | Design tool contrast ≠ rendered contrast. Measure with `axe-core` + axe-playwright.          |
| "The modal has a close button — keyboard works."       | WCAG 2.1.1 requires focus trap + ESC dismiss + focus restoration. Skill verifies all three.  |
| "ARIA labels are extra metadata — not critical."       | WCAG 4.1.2 requires `aria-label` / `aria-labelledby` for icon-only controls. Skill enforces. |
| "Screen reader testing is a separate sprint."          | Skill authors the harness AND runs it. Bundle the audit with the component.                  |
| "It's a tiny tweak — skip the audit."                  | Even small ARIA tweaks can regress entire landmark groups. Skill refuses silent acceptance.  |
| "The skill is core so it must apply."                  | Manual §6 + Tier 2 invariants: core tier ≠ auto-load. `disable_model_invocation: true`.      |
| "Auto-invoke the skill on every page render."          | Forbidden — `auto_invoke: false`. Skill refuses. Schedule via CI gate instead.               |
| "Alt text is the designer's responsibility, not mine." | Skill audits alt text against WCAG 1.1.1 + 1.4.5. Refuse silent pass when missing.           |
| "We support keyboard, that's WCAG enough."             | 2.1 covers only the floor. Skill covers 2.1–2.4 fully. No half-measures.                     |

---

## 4. EXECUTION STEPS

### Step 1 — Mount Verification (`.clinerules` §5 C74)

Run `git --no-pager grep -nE "<target_file>" src/` to verify every
`target_file` is imported by a live route. Orphan components pause per
Pause & Confer Protocol.

### Step 2 — WCAG Axis Sweep

Audit each `target_file` against the four POUR axes:

#### Perceivable (WCAG 1.x)

1. **1.1.1 Non-text Content** — every `<img>` carries meaningful `alt`.
2. **1.3.1 Info & Relationships** — semantic HTML for headings, lists, tables,
   landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`).
3. **1.4.3 Contrast (Minimum)** — text contrast ≥ 4.5:1 (or 3:1 for large text).
4. **1.4.5 Images of Text** — flag text rendered as raster unless essential.

#### Operable (WCAG 2.x)

1. **2.1.1 Keyboard** — every interactive element reachable + operable via keyboard.
2. **2.1.2 No Keyboard Trap** — focus trap + ESC + focus restoration in modals.
3. **2.4.3 Focus Order** — DOM order matches visual order.
4. **2.4.7 Focus Visible** — focus indicator visible at every interactive surface.

#### Understandable (WCAG 3.x)

1. **3.1.1 Language of Page** — `<html lang="…">` matches document locale.
2. **3.2.1 On Focus** — focus does not trigger unexpected context change.
3. **3.3.1 Error Identification** — form errors associated with `aria-describedby`.

#### Robust (WCAG 4.x)

1. **4.1.2 Name, Role, Value** — every interactive element has accessible name +
   correct ARIA role + current value.
2. **4.1.3 Status Messages** — `aria-live` regions for toast / dynamic updates.

### Step 3 — axe-core Playwright Harness

1. Author a Playwright spec under `src/tests/a11y/<route>.a11y.spec.ts` running
   `@axe-core/playwright` (`AxeBuilder`).
2. Enforce `wcag21aa` tag set.
3. Capture violations to a JSON artefact under `src/tests/a11y/__artefacts__/`.

### Step 4 — Keyboard-Only Walk

1. For each page, programmatically drive `Tab`, `Shift+Tab`, `Enter`, `Space`,
   `Esc`, arrow keys.
2. Confirm every interactive surface is reachable; every modal traps +
   restores focus; every menu navigable.
3. Atomic failure ledger entry on any failure.

### Step 5 — Screen Reader Smoke (NVDA / VoiceOver)

1. Author an NVDA / VoiceOver script via `@guidepup/playwright` (or operator-
   manual record-and-attest when running headless).
2. Verify landmark navigation (`D` / `F6` / rotor), heading navigation, and
   form-label association.
3. Findings appended to ledger.

### Step 6 — Atomic Failure Ledger

All findings appended to a single in-memory ledger; final `test.afterAll`-style
hook emits the entire ledger verbatim. **No short-circuiting mid-pipeline.**

### Step 7 — Emit Telemetry

- On load: `🔧 Loading skill: frontend-a11y 1.0.0 (Tier 2 — user-invoked)`
- On complete: `🔧 Skill complete: frontend-a11y (~N tokens)`

---

## 5. EXIT Criteria

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Invocation method is explicit-user-command (Step 0 invariant).
- [ ] Every `target_file` has a verified live importer (Step 1).
- [ ] All four POUR axes audited with zero `serious` or `critical` axe-core
      violations (Step 2).
- [ ] axe-core Playwright harness authored + passes locally (Step 3).
- [ ] Keyboard-only walk completes with no trap or unreachable element
      (Step 4).
- [ ] Screen reader smoke produces no surprise (or is operator-attested when
      headless) (Step 5).
- [ ] Failure ledger emitted in full to `report_destination` (Step 6).
- [ ] Total skill-chain token projection remains under 20% circuit breaker
      (Step 7).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** per
`.clinerules` §2 listing the failed criterion, the offending component path,
and the recommended remediation.

---

## 6. INVARIANTS — NEVER VIOLATED

1. `auto_invoke: false` — ZGem MUST refuse to load this skill from any
   heuristic (trigger-keyword match, codebase-evidence, etc.).
2. `disable_model_invocation: true` — ZGem MUST NOT auto-suggest this skill
   in chat output unless the operator has explicitly requested it.
3. `trigger_protocol: "user-command"` — the ONLY valid invocation is an
   operator-typed `@skill:frontend-a11y` directive.

Violating any invariant emits `🔧 Skill invariant violation: frontend-a11y —
   auto_invoke must remain false` and HALT per 20% Circuit Breaker.

---

## 7. RELATED PERSONA CONTRACT

This skill is co-stewarded by [`03-design-ai`](../../../03-design-ai.md). It
may be co-loaded with `styleseed-validator` (overlap on visual compliance)
and `styleseed-studio` (overlap on landmark semantics) but the aggregate
token budget MUST stay under 20%.

---
