@zgem-skill: gcloud-cli
Version: 1.0.0
Owner: Rules Gem (CodeSentry) + Google Cloud (external authority)
Persona: ops
Jurisdiction: apphosting.yaml, firebase.json, firestore.rules, .idx/**, scripts/**
Last Updated: 2026-09-14
Tier: core
Trigger Protocol: codebase-evidence
Token Budget: 5.0% of session quota
Vault Link: n/a

---

# ☁️ gcloud-cli — Google Cloud CLI Safety & IAM Rules

> **Target Persona:** `sysadmin-gem` (Cloud / Sysadmin Operator)
> **Authority:** Google Cloud `gcloud` CLI reference + Firebase App Hosting
> IAM documentation + Addy Osmani _"Cloud Config Drift"_ heuristics.
> **Status:** Active — Tier 1 gap skill, `auto_invoke: true`.

---

## 1. HEADER METADATA

| Field              | Value                                                      |
| ------------------ | ---------------------------------------------------------- |
| `skill_id`         | `gcloud-cli`                                               |
| `name`             | Google Cloud CLI — Safety, IAM, & Config-Drift Guards      |
| `version`          | `1.0.0`                                                    |
| `target_persona`   | `sysadmin-gem` (Operator / Sysadmin)                       |
| `tier`             | `core`                                                     |
| `auto_invoke`      | `true` (loaded at session boot — Tier 1 gap skill)         |
| `trigger_protocol` | `codebase-evidence` (plus `trigger-phrase-match` fallback) |
| `domain`           | `ops`                                                      |
| `owner`            | Rules Gem (CodeSentry) — Google Cloud external authority   |
| `status`           | `active`                                                   |
| `last_updated`     | `2026-09-14`                                               |
| `token_budget_pct` | `5.0`                                                      |
| `manifest_path`    | `.cline/skills/catalog/gcloud-cli/SKILL.md`                |

### 1.1 Trigger Keywords

`gcloud`, `google cloud`, `iam`, `apphosting`, `firebase deploy`,
`firestore rules deploy`, `service account`, `workload identity`,
`cloud run`, `gcp project`, `billing`, `config drift`, `sysadmin`,
`provision`, `firebase emulators`, `firebase auth:export`, `iam policy`.

---

## 2. PRECONDITIONS & INPUT SCHEMA

```jsonc
{
  "preconditions": [
    "target_persona == 'sysadmin-gem' OR task_keyword ∈ trigger_keywords[]",
    "task.action_class ∈ ['read', 'mutate-with-confirmation', 'autonomous-deploy']",
    "gcloud_auth.status == 'authenticated' (verified via `gcloud auth print-identity-token`)",
    "gcloud_config.project_id matches expected project from .cline/secrets/project-id (when present)",
    "session.token_usage_pct < 15 (leaving headroom for the 20% circuit breaker)",
  ],
  "input_schema": {
    "command": "string (must match ^gcloud [a-z-]+( [a-z-]+)*$ OR ^firebase [a-z:]+( [a-z-]+)*$)",
    "blast_radius": "string[] (POSIX paths or gcloud resource paths)",
    "escape_policy": "enum['read-only', 'mutate-with-confirmation', 'autonomous']",
    "rollback_command": "string? (POSIX shell command to undo, REQUIRED for autonomous)",
    "dry_run": "boolean (default true; false only after explicit user confirmation)",
  },
}
```

If any precondition fails, the skill MUST refuse to load and emit
`🔧 Skill refusal: gcloud-cli precondition not met — <reason>`.

---

## 3. ANTI-RATIONALIZATION TABLE

| ❌ Common AI Excuse                                              | ✅ Directive                                                                                          |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| "It's a `gcloud` read-only command — no harm done."              | Some `gcloud` reads still leak PII (e.g. `gcloud projects get-iam-policy`). Skill enforces redaction. |
| "Deploying to staging is safe, skip the rollback plan."          | Rollback command is REQUIRED per `escape_policy: autonomous`. Refuse load if absent.                  |
| "I'll just paste the service account key inline."                | Inline keys violate Addy Osmani secret-leak heuristic. Use workload-identity federation only.         |
| "`--quiet` will suppress any accidental prompt."                 | Quiet bypasses safety gates. Skill mandates interactive confirmation for `mutate-with-confirmation`.  |
| "Firebase emulators are local — no IAM risk."                    | Emulators can write to live project if mis-flagged. Skill enforces `--project` explicit binding.      |
| "The skill is core so it must apply."                            | Manual §6 forbids auto-loading by tier alone. Trigger keyword match required first.                   |
| "`gcloud config set` is harmless."                               | It mutates global state. Skill classifies as `mutate-with-confirmation`.                              |
| "I already checked IAM last sprint — config can't have drifted." | Config drift is the #1 cause of outages. Skill mandates re-verification every run.                    |
| "I'll just `gcloud iam service-accounts keys create`."           | User-managed keys are forbidden by Google best-practice + Addy Osmani heuristic. Use WIF.             |

---

## 4. EXECUTION STEPS

### Step 1 — Command Classification (`.clinerules` §3.1)

Classify the inbound command into one of three buckets per `escape_policy`:

- `read-only` → may execute autonomously.
- `mutate-with-confirmation` → MUST prompt user before execution.
- `autonomous` → MUST have `rollback_command` present; otherwise refuse.

### Step 2 — Dry-Run Gate

For every non-read-only command, run the equivalent `--dry-run` flag first
(if supported) OR the `gcloud ... --format="value(status)"` form. Surface the
resulting resource graph diff to the operator before execution.

### Step 3 — IAM Least-Privilege Check (OWASP A01:2021)

1. Confirm the active service account does NOT hold `roles/owner`.
2. Confirm `roles/run.invoker` is scoped to the App Hosting service, not
   `allUsers`.
3. Confirm Firestore rules deny anonymous reads on tenant collections.

### Step 4 — Project & Region Pinning

1. Inject `--project=<expected>` from `.cline/secrets/project-id` if missing.
2. Inject `--region=<expected>` from `apphosting.yaml` if missing.
3. **Refuse** if the explicit flag conflicts with `.cline/secrets/project-id`.

### Step 5 — Audit Trail Emission

Every command invocation appends to `.cline/lessons/vault/OPS-[N]-gcloud-audit.md`
with: timestamp, command (redacted), resource path, exit code, stdout SHA-256.

### Step 6 — Post-Run Verification

After `gcloud` mutates state, re-run the corresponding read-only command
to confirm the mutation landed as intended (no partial writes, no config
drift).

### Step 7 — Emit Telemetry

- On load: `🔧 Loading skill: gcloud-cli 1.0.0`
- On complete: `🔧 Skill complete: gcloud-cli (~N tokens)`

---

## 5. EXIT CRITERIA

The skill run is **VALID** iff **ALL** of the following are true:

- [ ] Command classification is unambiguous and matches `escape_policy`
      (Step 1).
- [ ] Dry-run output surfaced and operator-confirmed for non-read-only
      commands (Step 2).
- [ ] IAM least-privilege gates pass; no `roles/owner`; no `allUsers`
      invoker (Step 3).
- [ ] Project + region pinned from the secret store; conflicts refused
      (Step 4).
- [ ] Audit trail appended to the vault with redacted command + exit code
      (Step 5).
- [ ] Post-run read-back confirms intended mutation (Step 6).
- [ ] Total skill-chain token projection remains under 20% circuit breaker
      (Step 7).

If ANY criterion fails, the skill emits a **Circuit Breaker Brief** per
`.clinerules` §2.

---

## 6. ROLLBACK CONTRACT (Required for `escape_policy: autonomous`)

```jsonc
{
  "rollback_examples": {
    "gcloud iam service-accounts keys create": "gcloud iam service-accounts keys delete <KEY_ID> --iam-account=<SA>",
    "firebase deploy --only firestore:rules": "firebase deploy --only firestore:rules -m \"rollback to <PREV_SHA>\"",
    "gcloud run services update <SVC> --no-allow-unauthenticated": "gcloud run services update <SVC> --allow-unauthenticated",
  },
}
```

A missing rollback command for any autonomous mutation is a **hard refusal**.

---

## 7. RELATED PERSONA CONTRACT

This skill operates under `sysadmin-gem` jurisdiction. It may be co-loaded
with `security-hardening` (overlap on IAM gates) but the aggregate token
budget MUST stay under 20%.

---
