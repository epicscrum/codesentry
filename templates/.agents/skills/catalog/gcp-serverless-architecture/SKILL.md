@zgem-skill: gcp-serverless-architecture
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + sysadmin-gem
Persona: ops
Jurisdiction: apphosting.yaml, functions/src/\*\*, cors.json, .idx/dev.nix
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: persona-tether
Token Budget: 5.5% of session quota
Vault Link: n/a

---

# ☁️ gcp-serverless-architecture — IAM Policies & Serverless Deployment Boundaries

> **Target Persona:** `sysadmin-gem` (Cloud / Sysadmin Operator)
> **Authority:** Google Cloud IAM Conditions reference + Firebase App
> Hosting deployment contract + Cloud Functions Gen 2 IAM guide + OWASP
> A01/A05 boundary catalogue.
> **Status:** Active — Tier 3 ** persona-tether** gap skill.
> **Tether:** Loaded ONLY when the active session is bound to `sysadmin-gem`
> AND touches GCP IAM, App Hosting, or Cloud Functions boundaries.
> `auto_invoke: false` — even persona-matched load is opt-in.

---

## 1. HEADER METADATA

| Field              | Value                                                           |
| ------------------ | --------------------------------------------------------------- |
| `skill_id`         | `gcp-serverless-architecture`                                   |
| `skill_id`         | `gcp-serverless-architecture`                                   |
| `name`             | GCP Serverless Architecture — IAM & Deployment Boundaries       |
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
| `manifest_path`    | `.cline/skills/catalog/gcp-serverless-architecture/SKILL.md`    |

### 1.1 Trigger Keywords

`iam policy`, `iam conditions`, `service account`, `workload identity`,
`apphosting`, `app hosting yaml`, `cloud functions gen 2`, `cloud run`,
`deployment boundary`, `least privilege`, `iam role binding`,
`iam principal`, `iam audit`, `@skill:gcp-serverless-architecture`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "active_persona == 'sysadmin-gem' (persona-tether MUST be satisfied)",
    "task.touches_surface in ['apphosting.yaml', 'functions/src/**', 'cors.json', 'iam-policy', 'workload-identity', 'cloud-run-binding']",
    "auto_invoke == false (runtime MUST refuse any non-tethered invocation)",
    "session.token_usage_pct < 14.5 (leaving headroom for the 20% circuit breaker)",
    "no skill in the active chain has anti_pattern 'iam audit forbidden for read-only ops work'",
  ],
  "input_schema": {
    "target_files": "string[] (POSIX paths under apphosting.yaml, functions/src/**, cors.json)",
    "audit_axes": "enum['iam-least-privilege', 'workload-identity', 'deployment-boundary', 'cors-policy', 'all-gcp-serverless']",
    "diff_basis": "string? (commit SHA, branch, or 'working-tree')",
    "report_destination": "enum['stdout', '.cline/backlog-defects.md', 'playwright-report']",
    "max_findings": "integer (default 25; circuit breaker on >20% token projection)",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: gcp-serverless-architecture precondition not met — <reason>`.
If the persona is NOT `sysadmin-gem`, the skill refuses with
`🔧 Skill persona-tether violation: gcp-serverless-architecture requires sysadmin-gem`.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                             | ✅ Directive                                                                              |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| "It's a YAML change — IAM doesn't apply."                       | App Hosting YAML controls service-account identity. Skill audits every binding.           |
| "Cloud Functions need admin to deploy — give it `roles/owner`." | `roles/owner` is forbidden. Skill mandates scoped roles + Workload Identity Federation.   |
| "AllUsers invoker is fine — the function checks auth itself."   | Public invokers are surface area. Skill mandates `--no-allow-unauthenticated` baseline.   |
| "Service-account keys are easier than WIF."                     | User-managed keys are forbidden by Google best-practice. Skill enforces WIF-only.         |
| "CORS `*` is fine — internal API."                              | CORS `*` leaks via credentialed requests. Skill mandates allow-list.                      |
| "IAM changes don't need review — they're infra."                | IAM misconfiguration = tenant-level breach. Skill enforces 2-reviewer minimum via ledger. |
| "The skill is core so it must apply."                           | Manual §6 + Tier 3 tether: core tier + persona match ≠ auto-load. `auto_invoke: false`.   |
| "Skip the dry-run — it's read-only."                            | `--dry-run` is the ONLY safe way to audit IAM diffs. Skill mandates it.                   |
| "Persona-tether is bureaucratic — the task is small."           | Tier 3 invariants exist precisely for small ops changes. Skill refuses.                   |
| "Cross-project service account use is fine for one query."      | Cross-project trust = lateral movement vector. Skill mandates project-bound SA only.      |

---

## 4. EXECUTION STEPS

### Step 1 — Persona-Tether Validation

Verify `active_persona == 'sysadmin-gem'` BEFORE any other step. If mismatch,
emit refusal + halt per Tier 3 invariant.

### Step 2 — Mount Verification (`.clinerules` §5 C74)

Run `git --no-pager grep -nE "<target_file>" apphosting.yaml functions/ cors.json`
to verify every target file is wired into the deploy graph.

### Step 3 — IAM Least-Privilege Audit (OWASP A01:2021)

1. List every IAM binding via `gcloud projects get-iam-policy <PROJECT>
--format=json`.
2. Refuse any principal holding `roles/owner` unless explicitly approved
   by Colin (and recorded in `.cline/lessons/vault/OPS-*`).
3. Refuse any binding to `allUsers` or `allAuthenticatedUsers`.
4. Confirm service-account impersonation flows use `--impersonate-service-
account` ONLY (no inline key export).

### Step 4 — Workload Identity Federation (WIF) Audit

1. Confirm App Hosting runtime SA authenticates via WIF, not user-managed
   keys.
2. Confirm `apphosting.yaml` declares the correct WIF pool + provider.
3. Confirm no `*.json` service-account keys in source (`functions/src/`,
   `src/`, root).

### Step 5 — Cloud Functions / Cloud Run Boundary Audit

1. Confirm `--no-allow-unauthenticated` baseline on every Cloud Function /
   Cloud Run service.
2. Confirm `--ingress=internal` for admin-only functions; `--ingress=
internal-and-cloud-load-balancing` for public-facing.
3. Confirm Egress settings (`--egress-settings=private-ranges-only`)
   unless explicitly widened with documented justification.

### Step 6 — App Hosting YAML Audit

1. Confirm `apphosting.yaml` declares only the minimum required env vars.
2. Refuse plaintext secrets (use Secret Manager references).
3. Confirm `serviceAccount` field matches the WIF-bound identity.

### Step 7 — CORS Policy Audit

1. Confirm `cors.json` allow-list is explicit (no `*`).
2. Confirm allowed methods/headers are minimum required.
3. Confirm `Access-Control-Allow-Credentials: true` ONLY when paired with
   explicit `Origin` (never with `*`).

### Step 8 — Atomic Failure Ledger

All findings appended to a single in-memory ledger; final summary hook
emits the entire ledger. **No short-circuiting mid-pipeline.**

### Step 9 — Emit Telemetry

- On load: `🔧 Loading skill: gcp-serverless-architecture 1.0.0 (Tier 3 — persona-tether)`
- On complete: `🔧 Skill complete: gcp-serverless-architecture (~N tokens)`

---

## 5. EXIT Criteria

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Persona-tether match confirmed (Step 1).
- [ ] Every `target_file` has a verified live importer (Step 2).
- [ ] IAM audit confirms zero `roles/owner`, zero `allUsers` bindings
      (Step 3).
- [ ] WIF audit confirms zero user-managed keys in source (Step 4).
- [ ] Cloud Function / Cloud Run ingress + egress meet baseline (Step 5).
- [ ] App Hosting YAML declares env via Secret Manager only (Step 6).
- [ ] CORS allow-list is explicit and `*`-free (Step 7).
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
 gcp-serverless-architecture — persona-tether mismatch` and HALT per 20%
Circuit Breaker.

---

## 7. RELATED PERSONA CONTRACT

This skill is **always** loaded under the jurisdiction of `sysadmin-gem`.
It MAY be co-loaded with `gcloud-cli` (overlap on gcloud safety) and
`firebase-architect` (overlap on Firestore auth) but the aggregate token
budget MUST stay under 20%.

---
