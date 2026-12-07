@zgem-skill: firebase-architect
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + sysadmin-gem
Persona: ops
Jurisdiction: firestore.rules, firestore.indexes.json, functions/src/**, src/lib/data/**
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: persona-tether
Token Budget: 5.5% of session quota
Vault Link: n/a

---

# 🔥 firebase-architect — Firestore Rules & Auth Security Schemas

> **Target Persona:** `sysadmin-gem` (Cloud / Sysadmin Operator)
> **Authority:** Firebase Firestore Security Rules reference + Firebase Auth
> Identity Platform claims spec + Zod 3 schema evolution laws.
> **Status:** Active — Tier 3 ** persona-tether** gap skill.
> **Tether:** Loaded ONLY when the active session is bound to `sysadmin-gem`
> (jurisdiction match) AND the task touches Firestore rules / auth / Zod
> schemas. `auto_invoke: false` — even persona-matched load is opt-in.

---

## 1. HEADER METADATA

| Field              | Value                                                           |
| ------------------ | --------------------------------------------------------------- |
| `skill_id`         | `firebase-architect`                                            |
| `name`             | Firebase Architect — Firestore Rules & Auth Security Schemas    |
| `version`          | `1.0.0`                                                         |
| `target_persona`   | `sysadmin-gem`                                                  |
| `tier`             | `core`                                                          |
| `auto_invoke`      | `false` (persona-tethered; opt-in load per match)               |
| `trigger_protocol` | `persona-tether` (loads when persona == `sysadmin-gem` AND task |
|                    | surface matches; never via heuristic alone)                     |
| `domain`           | `ops`                                                           |
| `owner`            | Rules Gem (CodeSentry) — sysadmin-gem primary                   |
| `status`           | `active`                                                        |
| `last_updated`     | `2026-09-14`                                                    |
| `token_budget_pct` | `5.5`                                                           |
| `manifest_path`    | `.cline/skills/catalog/firebase-architect/SKILL.md`             |

### 1.1 Trigger Keywords

`firestore rules`, `firestore.rules`, `firebase auth`, `firebase security`,
`identity platform`, `custom claims`, `auth schema`, `zod schema evolution`,
`tenant isolation firestore`, `firestore composite index`, `security rules
match`, `request.auth.token`, `business_id claim`, `@skill:firebase-architect`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "active_persona == 'sysadmin-gem' (persona-tether MUST be satisfied)",
    "task.touches_surface in ['firestore.rules', 'firestore.indexes.json', 'auth/custom-claims', 'zod-schema', 'tenant-isolation-firestore']",
    "auto_invoke == false (runtime MUST refuse any non-tethered invocation)",
    "session.token_usage_pct < 14.5 (leaving headroom for the 20% circuit breaker)",
    "no skill in the active chain has anti_pattern 'firestore audit forbidden for read-only data work'",
  ],
  "input_schema": {
    "target_files": "string[] (POSIX paths under firestore.rules, firestore.indexes.json, functions/src/**, src/lib/data/**)",
    "audit_axes": "enum['firestore-rules', 'auth-claims', 'zod-boundary', 'tenant-isolation', 'index-coverage', 'full-firebase-security']",
    "diff_basis": "string? (commit SHA, branch, or 'working-tree')",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'firestore-emulator-log']",
    "max_findings": "integer (default 30; circuit breaker on >20% token projection)",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: firebase-architect precondition not met — <reason>`. If
the persona is NOT `sysadmin-gem`, the skill refuses with
`🔧 Skill persona-tether violation: firebase-architect requires sysadmin-gem`.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                          | ✅ Directive                                                                                |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| "Firestore rules are syntax-checked by the deploy step."     | Deploy-time syntax check ≠ runtime tenant isolation. Skill audits per-resource allow/deny.  |
| "Auth claims don't need validation — Firebase signs them."   | Custom claims are user-controllable. Skill mandates server-side validation.                 |
| "We have `request.auth != null` — that's tenant isolation."  | Authenticated ≠ tenant-scoped. Skill requires `business_id` claim match.                    |
| "It's a one-line Zod fix — skip the schema-evolution audit." | Zod changes break legacy docs. Skill enforces `.default()` / `.optional()` backward compat. |
| "Composite indexes auto-create on deploy."                   | They do NOT — explicit `firestore.indexes.json` required. Skill verifies coverage.          |
| "The skill is core so it must apply."                        | Manual §6 + Tier 3 tether: core tier + persona match ≠ auto-load. `auto_invoke: false`.     |
| "Skip the emulator run — deploy to staging."                 | Skill mandates `firebase emulators:exec` for rules + auth round-trip before staging.        |
| "Functions can do admin SDK writes anywhere."                | Admin SDK bypasses rules. Skill mandates explicit justification + scoped collection allow.  |
| "The persona is sysadmin-gem but the task is small UI."      | Persona-tether fails. Skill refuses — UI work belongs in a different chain.                 |
| "Just disable security rules for the staging env."           | Skill mandates `--emulator-only` flag, never `--force` or comment-out.                      |

---

## 4. EXECUTION STEPS

### Step 1 — Persona-Tether Validation

Verify `active_persona == 'sysadmin-gem'` BEFORE any other step. If mismatch,
emit refusal + halt per Tier 3 invariant.

### Step 2 — Mount Verification (`.clinerules` §5 C74)

Run `git --no-pager grep -nE "<target_file>" firestore.rules firestore.indexes.json functions/src/ src/lib/data/`
to verify every target file is wired into the live deployment graph.

### Step 3 — Firestore Rules Audit

For every `match /collection/{doc}` clause:

1. Confirm `request.auth != null` guard where applicable.
2. Confirm `request.auth.token.business_id == resource.data.business_id`
   bound for read + write.
3. Confirm explicit `allow create / update / delete / read` granularity (no
   blanket `allow write: if …` that admits all four operations).
4. Surface any `match /{document=**}` catch-all into the atomic failure
   ledger (CRITICAL — universal catch-all = tenant leak).

### Step 4 — Auth Claims & Custom Claims Audit

1. Confirm custom claims (`business_id`, `role`, `tenant_tier`) are issued via
   `admin.auth().setCustomUserClaims()` server-side ONLY.
2. Confirm client SDK reads claims via `user.getIdTokenResult()` + cache
   invalidation hooks.
3. Surface any client-side claim writes into the ledger.

### Step 5 — Zod Boundary Schema Evolution

For every Zod schema at a public entry point:

1. Verify `.default()` / `.optional()` back-compat for legacy Firestore
   documents (`.clinerules` §3 + `AGENTS.md` §3).
2. Run `zod-prisma`-style generation diff against the previous schema.
3. Surface breaking changes into the ledger.

### Step 6 — Composite Index Coverage

1. Diff the active `firestore.indexes.json` against the queries invoked by
   Server Actions + API routes.
2. Surface missing composite indexes into the ledger (single-field queries
   need no index; compound / orderBy / where combinations DO).
3. Generate the missing entries in `firestore.indexes.json` as a draft PR.

### Step 7 — Emulator Round-Trip

Run `firebase emulators:exec --only firestore,auth "vitest run src/tests/firebase"`
to:

1. Boot rules + auth emulators.
2. Execute the security harness spec.
3. Confirm zero rule-rejection failures.

### Step 8 — Atomic Failure Ledger

All findings appended to a single in-memory ledger; final summary hook emits
the entire ledger. **No short-circuiting mid-pipeline.**

### Step 9 — Emit Telemetry

- On load: `🔧 Loading skill: firebase-architect 1.0.0 (Tier 3 — persona-tether)`
- On complete: `🔧 Skill complete: firebase-architect (~N tokens)`

---

## 5. EXIT Criteria

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Persona-tether match confirmed (Step 1).
- [ ] Every `target_file` has a verified live importer (Step 2).
- [ ] Firestore rules pass per-resource granularity audit; zero catch-all
      `match /{document=**}` clauses (Step 3).
- [ ] Auth claims audit confirms server-side issuance only (Step 4).
- [ ] Zod schemas pass back-compat gate for all touched fields (Step 5).
- [ ] Composite index coverage diff surfaces zero missing indexes (Step 6).
- [ ] Emulator round-trip exits 0 (Step 7).
- [ ] Failure ledger emitted in full to `report_destination` (Step 8).
- [ ] Total skill-chain token projection remains under 20% circuit breaker
      (Step 9).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** per
`.clinerules` §2 listing the failed criterion, the offending file path, and
the recommended remediation.

---

## 6. INVARIANTS — NEVER VIOLATED

1. `auto_invoke: false` — ZGem MUST refuse to load this skill from any
   heuristic.
2. `trigger_protocol: "persona-tether"` — the ONLY valid invocation path
   is via runtime detection that `active_persona == 'sysadmin-gem'`.
3. **Tether scope:** the skill MUST NOT engage for non-sysadmin personas
   even when trigger keywords match.

Violating any invariant emits `🔧 Skill invariant violation:
 firebase-architect — persona-tether mismatch` and HALT per 20%
Circuit Breaker.

---

## 7. RELATED PERSONA CONTRACT

This skill is **always** loaded under the jurisdiction of `sysadmin-gem`.
It MAY be co-loaded with `gcloud-cli` (overlap on IAM + deploy boundaries)
and `security-hardening` (overlap on multi-tenant isolation) but the
aggregate token budget MUST stay under 20%.

---
