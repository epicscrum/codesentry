## C76 — EPIC RE-ALIGNMENT: crm_complete as Sole Authoritative Completeness Signal

### Date

2026-09-01

### Incident

- EPIC RE-ALIGNMENT (Sprint 2026-09) required eliminating the legacy `status: "Active"` field from client Firestore writes and enforcing `crm_complete: boolean` as the **sole authoritative completeness trigger**, with `client_status: "LEAD" | "COMPLETE"` derived dynamically by `evaluateClientStatus()`.
- Pre-existing payload at [`client-management.actions.ts:163`](src/lib/clients/actions/client-management.actions.ts:163) (now extracted to [`client-management.helpers.ts:274`](src/lib/clients/actions/client-management.helpers.ts:274)) wrote both `crm_complete` AND a redundant `status: "Active"` string — risking downstream consumers to fork on the legacy field and bypass the canonical evaluator.
- 50+ downstream references to `provisional_client_name` (a **document-level** field, not a client-record field) initially looked like scope contamination but were correctly scoped to invoice/quotation wizard forms (out of Task 3 jurisdiction — Task 4 territory).

### Root Cause

The dual-write pattern (`status: "Active"` + `crm_complete`) was an artifact of an earlier EPIC-CRM-001 Pass that pre-dated the canonical `evaluateClientStatus()` evaluator. The legacy `status` string was retained "for backward-compat" but had **zero active consumers** (`git grep 'client.status === "Active"'` returned no matches across `src/`).

### The Law

When a derived signal (`client_status`) and a trigger signal (`crm_complete`) are written together, the trigger signal MUST be the sole persistence authority. Legacy status strings MUST be stripped from the write path once `git grep` confirms zero consumers. Derivation invariants MUST be documented inline via JSDoc to prevent future forks.

### The Fix

1. **Stripped** `status: "Active"` from `firestorePayload` at [`client-management.helpers.ts:274`](src/lib/clients/actions/client-management.helpers.ts:274) — replaced with a tombstone comment citing the EPIC + grep audit date.
2. **Documented** the derivation invariant at [`client-status.utils.ts:170`](src/lib/utils/client-status.utils.ts:170) — explicitly stating `client_status` is derived from `crm_complete` via the evaluator; the resolver hierarchy is presentation-only.
3. **Verified** `crm_complete === true` is the canonical complete signal at [`client-status.utils.ts:191`](src/lib/utils/client-status.utils.ts:191) and [`client-management.helpers.ts:220`](src/lib/clients/actions/client-management.helpers.ts:220).
4. **Audited** zero consumer reliance via `git grep 'client.status === "Active"'` (exit code 1 = no matches).
5. **Scoped-out** `provisional_client_name` references (document-level wizard field, not client-record field) — confirmed they belong to Task 4.

### Files Affected

- `src/lib/clients/actions/client-management.helpers.ts` — removed `status: "Active"`, added tombstone comment
- `src/lib/utils/client-status.utils.ts` — added JSDoc derivation-invariant lock at `resolveClientStatus()`
- `.cline/lessons/00-master-index.md` — added C76 row to the Code domain
- `examples/invoice-manager-reference/lessons/vault/C76-crm-complete-solo-authority-status-deprecation.md` — this file
