@zgem-skill: security-hardening
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + Addy Osmani (external authority)
Persona: pentest
Jurisdiction: src/**/\*.{ts,tsx}, firestore.rules, functions/src/**
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: codebase-evidence
Token Budget: 6.0% of session quota
Vault Link: n/a

---

# 🛡️ security-hardening — Addy Osmani Security Audit & OWASP Rules

> **Target Persona:** `05-pentest-ai` (The PenTest AI / Security QA)
> **Authority:** Addy Osmani — _"Modern JavaScript Security"_ (security audit
> heuristics) + OWASP Top 10 (2021) control catalogue.
> **Status:** Active — Tier 1 gap skill, `auto_invoke: true`.

---

## 1. HEADER METADATA

| Field              | Value                                                      |
| ------------------ | ---------------------------------------------------------- |
| `skill_id`         | `security-hardening`                                       |
| `name`             | Security Hardening — Addy Osmani Audit + OWASP Rules       |
| `version`          | `1.0.0`                                                    |
| `target_persona`   | `05-pentest-ai` (PenTest AI / Security QA)                 |
| `tier`             | `core`                                                     |
| `auto_invoke`      | `true` (loaded at session boot — Tier 1 gap skill)         |
| `trigger_protocol` | `codebase-evidence` (plus `trigger-phrase-match` fallback) |
| `domain`           | `pentest`                                                  |
| `owner`            | Rules Gem (CodeSentry) — Addy Osmani external authority    |
| `status`           | `active`                                                   |
| `last_updated`     | `2026-09-14`                                               |
| `token_budget_pct` | `6.0`                                                      |
| `manifest_path`    | `.cline/skills/catalog/security-hardening/SKILL.md`        |

### 1.1 Trigger Keywords

`security audit`, `owasp`, `addy osmani security`, `multi-tenant isolation`,
`tenant leak`, `rls`, `firebase rules`, `zod boundary`, `input fuzzing`,
`pii masking`, `security review`, `vulnerability`, `xss`, `csrf`, `ssrf`,
`hardening`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

Before ZGem may load this skill, **ALL** of the following must be true:

```jsonc
{
  "preconditions": [
    "target_persona == '05-pentest-ai' OR task_keyword ∈ trigger_keywords[]",
    "task.touches_surface in ['firestore', 'api-route', 'server-action', 'zod-schema', 'auth-flow', 'tenant-data']",
    "session.token_usage_pct < 14 (loading + work must stay under 20% circuit breaker)",
    "no skill in the active chain has anti_pattern 'security audit forbidden for pure UI work'",
  ],
  "input_schema": {
    "target_files": "string[] (POSIX repo-relative paths)",
    "audit_lens": "enum['multi-tenant-isolation', 'input-fuzzing', 'pii-masking', 'route-hardening', 'owasp-top10', 'addy-osmani-deep']",
    "diff_basis": "string? (commit SHA, branch, or 'working-tree')",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'playwright-report']",
    "max_findings": "integer (default 25; circuit breaker on >20% token projection)",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: security-hardening precondition not met — <reason>`.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                             | ✅ Directive                                                                                |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| "It's pure UI work, no Firestore surface — skip the skill."     | Loading is forbidden by §1.2 input gate. Do NOT load. Skill emits refusal, not silent skip. |
| "It's a small change, one Zod field — I'll inline the check."   | Inline checks bypass the audit trail. Load it; the audit ledger IS the value.               |
| "The skill might give me ideas."                                | Anti-pattern from Manual §6. Refuse load.                                                   |
| "OWASP Top 10 doesn't apply to a serverless function."          | It absolutely does. Load skill; SSRF / injection / IAM misconfiguration are all Top-10.     |
| "I already enforced `business_id` in the action — good enough." | One enforcement point ≠ tenant isolation. Skill requires per-layer verification.            |
| "Addy Osmani's notes are just opinions."                        | They are battle-tested heuristics. Skill mandates them unless repo standard overrides.      |
| "The skill is core so it must apply."                           | Manual §6 forbids auto-loading by tier alone. Trigger keyword match required first.         |
| "We have Playwright E2E — that covers security."                | E2E catches regression, not design flaws. Skill runs before code lands, not after.          |

---

## 4. EXECUTION STEPS

The skill executes the following deterministic pipeline. **Do NOT skip a step.**

### Step 1 — Mount Verification (`.clinerules` §5 C74)

Run `git --no-pager grep -nE "<target_file>" src/` to verify each `target_file`
is actually imported by a live active route. If zero importers, halt per
Pause & Confer Protocol — orphan-target halt.

### Step 2 — Multi-Tenant Isolation Sweep (OWASP A01:2021)

For every Firestore query, API route, and Server Action:

1. Confirm `business_id` derivation from verified session cookie (not URL/body).
2. Confirm every `where()` clause chains the tenant bound.
3. Confirm `firestore.rules` denies cross-tenant reads (`allow read: if request.auth.token.business_id == resource.data.business_id`).
4. Surface **every** unprotected read path into the atomic failure ledger.

### Step 3 — Input Fuzzing & Zod Boundary Check (OWASP A03:2021)

For every Zod schema at a public entry point:

1. Inject high-entropy strings, malformed JSON, unicode overflows, SQL/XSS
   payloads (per Addy Osmani fuzzing heuristic set).
2. Verify `.default()` / `.optional()` back-compat for legacy Firestore docs
   (`.clinerules` §3 + `AGENTS.md` §3).
3. Verify error messages do not leak schema internals to the client.

### Step 4 — PII Masking Audit (OWASP A04:2021 + POPIA)

1. RSA IDs, phone numbers, emails masked in UI (`***-***-1234`).
2. Server logs redacted via central logger before they reach the reporter.
3. E2E Spider harness redacts PII before persisting artefacts.

### Step 5 — Route Hardening (OWASP A05/A07/A10:2021)

1. `next.config.mjs` headers: CSP, HSTS, X-Frame-Options, Referrer-Policy.
2. Firebase App Hosting IAM: deny `*` on `roles/run.invoker` for non-public
   routes.
3. CORS allow-list: confirm `cors.json` does not permit `origin: "*"`.

### Step 6 — Addy Osmani Deep Audit

Run the Addy Osmani "Modern JavaScript Security" heuristic checklist:

- Bundle-level secrets scan (`grep -rE "(AKIA|sk_live|pk_live|ghp_)" src/ functions/`).
- Dependency audit (`npm audit --omit=dev` exit code MUST be 0).
- Prototype-pollution guard check (`Object.assign({}, untrusted)` → reject).
- ReDoS pattern detection (`/(a+)+$/` family regexes → flag).

### Step 7 — Atomic Failure Ledger Write

All findings appended to a single in-memory ledger; final `test.afterAll`-style
hook emits the entire ledger verbatim. **No short-circuiting mid-pipeline.**

### Step 8 — Emit Telemetry

- On load: `🔧 Loading skill: security-hardening 1.0.0`
- On complete: `🔧 Skill complete: security-hardening (~N tokens)`

---

## 5. EXIT CRITERIA

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Every `target_file` has a verified live importer (Step 1).
- [ ] `business_id` enforcement is provable at every layer (Step 2).
- [ ] Zod fuzzing produced zero schema-leak errors and all `.default()` /
      `.optional()` legacy paths still parse (Step 3).
- [ ] PII masking is verified in UI render output AND log artefacts (Step 4).
- [ ] `next.config.mjs` + `cors.json` + IAM rules pass OWASP A05/A07/A10
      gates (Step 5).
- [ ] Addy Osmani heuristic sweep produced zero unaddressed high-severity
      findings (Step 6).
- [ ] Failure ledger emitted in full to the chosen `report_destination`
      (Step 7).
- [ ] Total skill-chain token projection remains under the 20% circuit
      breaker cap (Step 8).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** (`.clinerules`
§2) listing the failed criterion, the offending file paths, and the
recommended next action for Colin.

---

## 6. RELATED PERSONA CONTRACT

This skill is **always** loaded under the jurisdiction of
[`.cline/05-pentest-ai.md`](../../../05-pentest-ai.md). Any deviation requires
explicit Pause & Confer authorization.

---
