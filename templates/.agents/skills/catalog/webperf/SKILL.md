@zgem-skill: webperf
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + 07-vitest-ai
Persona: code
Jurisdiction: src/**/\*.{ts,tsx}, next.config.mjs, public/**, package.json
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: user-command
Token Budget: 4.0% of session quota
Vault Link: n/a

---

# ⚡ webperf — Core Web Vitals & Bundle Profiling

> **Target Persona:** `07-vitest-ai` (Vitest / unit-integration specialist
> — re-purposed here for browser-runtime profiling harnesses)
> **Authority:** Google's Core Web Vitals specification (LCP / INP / CLS /
> TTFB) + Web Vitals Chrome extension API + Next.js Bundle Analyzer output.
> **Status:** Active — Tier 2 **user-invoked** gap skill.
> **Invariants:** `auto_invoke: false`, `disable_model_invocation: true`,
> `trigger_protocol: "user-command"`.

---

## 1. HEADER METADATA

| Field                      | Value                                                        |
| -------------------------- | ------------------------------------------------------------ |
| `skill_id`                 | `webperf`                                                    |
| `name`                     | Web Performance — Core Web Vitals & Bundle Profiling         |
| `version`                  | `1.0.0`                                                      |
| `target_persona`           | `07-vitest-ai` (profiling harness author / perf measurement) |
| `tier`                     | `core`                                                       |
| `auto_invoke`              | `false` (NEVER loaded automatically)                         |
| `disable_model_invocation` | `true` (reachable only via explicit user command)            |
| `trigger_protocol`         | `user-command` (e.g. `@skill:webperf`)                       |
| `domain`                   | `code`                                                       |
| `owner`                    | Rules Gem (CodeSentry) — 07-vitest-ai co-steward             |
| `status`                   | `active`                                                     |
| `last_updated`             | `2026-09-14`                                                 |
| `token_budget_pct`         | `4.0`                                                        |
| `manifest_path`            | `.cline/skills/catalog/webperf/SKILL.md`                     |

### 1.1 Trigger Keywords

`core web vitals`, `cwv`, `lcp`, `inp`, `cls`, `ttfb`, `fcp`,
`bundle size`, `bundle analyzer`, `web vitals`, `performance budget`,
`perf budget`, `page speed`, `lighthouse`, `@skill:webperf`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "invocation_method == 'explicit-user-command' (i.e. `@skill:webperf` typed by operator)",
    "target_persona in ['07-vitest-ai', '06-playwright-ai', '02-code-ai']",
    "task.touches_surface in ['next-config', 'bundle', 'page-runtime', 'asset-pipeline']",
    "session.token_usage_pct < 16 (leaving headroom for the 20% circuit breaker)",
    "auto_invoke == false must be enforced at runtime (skill refuses to load if model-side heuristic attempts to invoke it)",
  ],
  "input_schema": {
    "target_routes": "string[] (POSIX paths under src/app/**, or full URLs)",
    "metric_focus": "enum['lcp', 'inp', 'cls', 'ttfb', 'fcp', 'all-core-web-vitals']",
    "bundle_target": "string? (Next.js route or chunk glob)",
    "device_profile": "enum['mobile-mid-tier', 'desktop-high-end', 'custom']",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'playwright-report']",
    "perf_budget": {
      "lcp_ms": "integer? (default 2500)",
      "inp_ms": "integer? (default 200)",
      "cls": "number?  (default 0.1)",
      "ttfb_ms": "integer? (default 800)",
    },
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: webperf precondition not met — <reason>`. The
`disable_model_invocation: true` invariant MUST be enforced by the runtime
loader — if the skill is reached from a non-explicit invocation, it MUST
emit a refusal + halt per the 20% Circuit Breaker.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                       | ✅ Directive                                                                                        |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| "Performance is non-functional — defer to QA."            | Performance regressions block PR merges per AGENTS.md §3. Load the skill NOW.                       |
| "Bundle size grew by 50KB, that's fine."                  | 50KB JS = ~150ms LCP on mid-tier mobile. Skill runs the budget gate; refuse silent acceptance.      |
| "Lighthouse score is 92 — good enough."                   | CWV thresholds are absolute, not Lighthouse synthetic. Skill measures against real-user budget.     |
| "INP replaced FID — old docs still apply."                | FID is deprecated. Skill mandates the 2024 INP rubric.                                              |
| "Images are already compressed — skip the audit."         | Skill mandates `next/image` AVIF/WebP + `sizes` attribute verification, even if compressed.         |
| "It's a unit test target — Vitest can't profile browser." | Vitest + jsdom + Playwright trace is the exact harness. Skill authors it.                           |
| "We don't have a perf budget yet."                        | Then the skill authors the budget proposal as a draft ADR before measurement.                       |
| "The skill is core so it must apply."                     | Manual §6 forbids auto-loading by tier alone. This skill ALSO has `disable_model_invocation: true`. |
| "Just measure once and move on."                          | CWV is a continuous budget. Skill mandates baseline + delta + drift detection.                      |
| "Auto-invoke the skill on every commit."                  | Forbidden — `auto_invoke: false`. Skill refuses. Use CI gate instead.                               |

---

## 4. EXECUTION STEPS

### Step 1 — Mount Verification (`.clinerules` §5 C74)

Run `git --no-pager grep -nE "<target_route>" src/` to verify each route is
live-imported. Orphan routes pause per Pause & Confer Protocol.

### Step 2 — Performance Budget Definition

1. Read `docs/PERFORMANCE_BUDGET.md` if present; otherwise draft a proposal
   with the default `perf_budget` from §2 above.
2. Surface the budget to the operator for explicit confirmation BEFORE
   measurement begins.

### Step 3 — Browser-Runtime Profiling Harness (Vitest)

1. Author a Vitest spec under `src/tests/perf/<route>.perf.test.ts` using:
   - `playwright` + `chromium` for `mobile-mid-tier` emulation.
   - `web-vitals` package (`onLCP`, `onINP`, `onCLS`) via `webVitals.onXXX()`.
   - Network throttling: Slow 4G + 4× CPU slowdown for mobile profile.
2. Capture metric deltas to a JSON artefact under `src/tests/perf/__artefacts__/`.

### Step 4 — Bundle Profiling

1. Run `npx next build --profile` and capture `.next/analyze/` output.
2. Diff against previous build's `report.json`. Surface >10% chunk growth.
3. Flag every new dependency > 25KB gzipped for review.

### Step 5 — Core Web Vitals Measurement

For each `target_route`:

1. **LCP** ≤ budget (`lcp_ms`).
2. **INP** ≤ budget (`inp_ms`) — measured across 50+ user interactions.
3. **CLS** ≤ budget (`cls`).
4. **TTFB** ≤ budget (`ttfb_ms`).

Any breach is appended to the atomic failure ledger. No silent pass.

### Step 6 — Atomic Failure Ledger

All breaches emitted via a single `test.afterAll`-style hook. **Never
short-circuit mid-run.**

### Step 7 — Emit Telemetry

- On load: `🔧 Loading skill: webperf 1.0.0 (Tier 2 — user-invoked)`
- On complete: `🔧 Skill complete: webperf (~N tokens)`

### Step 8 — Persist Budget ADR (one-time)

If no `docs/PERFORMANCE_BUDGET.md` exists, the skill authors an ADR stub
under `.cline/docs/adr/ADR-WEBPERF-001.md` with the proposed budget + measurement
protocol. Operator review required before adoption.

---

## 5. EXIT Criteria

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Invocation method is explicit-user-command (Step 0 invariant).
- [ ] Every `target_route` has a verified live importer (Step 1).
- [ ] Performance budget is explicitly defined and operator-confirmed
      (Step 2).
- [ ] Vitest profiling harness authored + passes locally (Step 3).
- [ ] Bundle diff surfaced; no chunk > 10% growth unaddressed (Step 4).
- [ ] CWV thresholds measured and met at the chosen `device_profile`
      (Step 5).
- [ ] Failure ledger emitted in full to `report_destination` (Step 6).
- [ ] ADR stub authored when no existing budget file (Step 8).
- [ ] Total skill-chain token projection remains under 20% circuit breaker
      (Step 7).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** per
`.clinerules` §2 listing the failed criterion, the offending route or chunk,
and the recommended remediation.

---

## 6. INVARIANTS — NEVER VIOLATED

1. `auto_invoke: false` — ZGem MUST refuse to load this skill from any
   heuristic (trigger-keyword match, codebase-evidence, etc.).
2. `disable_model_invocation: true` — ZGem MUST NOT auto-suggest this skill
   in chat output unless the operator has explicitly requested it.
3. `trigger_protocol: "user-command"` — the ONLY valid invocation is an
   operator-typed `@skill:webperf` directive.

Violating any invariant emits `🔧 Skill invariant violation: webperf —
   auto_invoke must remain false` and HALT per 20% Circuit Breaker.

---

## 7. RELATED PERSONA CONTRACT

This skill is co-stewarded by [`07-vitest-ai`](../../../07-vitest-ai.md) and
[`06-playwright-ai`](../../../06-playwright-ai.md). It may be co-loaded with
`styleseed-validator` (overlap on visual measurement) but the aggregate
token budget MUST stay under 20%.

---
